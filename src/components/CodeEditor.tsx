import React, { useEffect, useRef } from 'react';
import {
  Decoration,
  DecorationSet,
  EditorView,
  GutterMarker,
  drawSelection,
  gutter,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
} from '@codemirror/view';
import { EditorState, RangeSet, StateEffect, StateField } from '@codemirror/state';
import { python } from '@codemirror/lang-python';
import { oneDark } from '@codemirror/theme-one-dark';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { bracketMatching, indentOnInput, indentUnit } from '@codemirror/language';
import {
  autocompletion,
  completionKeymap,
  type Completion,
  type CompletionContext,
  type CompletionResult,
} from '@codemirror/autocomplete';
import { API_DOCS, ENTITY_FIELDS, ENUM_DOCS } from '../python';

const ENUM_MEMBER_COMPLETIONS = new Map<string, Completion[]>(
  ENUM_DOCS.map((enumDoc) => [
    enumDoc.name,
    enumDoc.members.map((m) => ({
      label: m.name,
      type: 'enum',
      detail: m.meta ? `${enumDoc.name} · ${m.meta}` : enumDoc.name,
      info: m.description,
    })),
  ])
);

const ENTITY_PROP_COMPLETIONS: Completion[] = ENTITY_FIELDS.map((f) => ({
  label: f.name,
  type: 'property',
  detail: f.type,
  info: f.description,
}));

const TOP_LEVEL_COMPLETIONS: Completion[] = [
  ...ENUM_DOCS.map((e) => ({
    label: e.name,
    type: 'class',
    detail: 'Enum',
    info: `${e.summary} — ${e.description}`,
    boost: 2,
  })),
  ...(['North', 'South', 'East', 'West'] as const).map((dir) => ({
    label: dir,
    type: 'constant',
    detail: `Direction.${dir}`,
    info: `Compass direction alias for Direction.${dir}.`,
    boost: 1,
  })),
  ...API_DOCS.map((fn) => ({
    label: fn.name,
    type: 'function',
    detail: `-> ${fn.returns}`,
    info: `${fn.signature}\n\n${fn.description}`,
    apply: fn.params.length === 0 ? `${fn.name}()` : `${fn.name}(`,
    boost: 2,
  })),
];

function botPythonCompletions(context: CompletionContext): CompletionResult | null {
  // Dot-completion: e.g. Resources.Tit or ore.dis
  const dotMatch = context.matchBefore(/([A-Za-z_]\w*)\.(\w*)$/);
  if (dotMatch) {
    const dotIdx = dotMatch.text.indexOf('.');
    const prefixObj = dotMatch.text.slice(0, dotIdx);
    const from = dotMatch.from + dotIdx + 1;

    const enumOptions = ENUM_MEMBER_COMPLETIONS.get(prefixObj);
    if (enumOptions) {
      return {
        from,
        options: enumOptions,
        validFor: /^\w*$/,
      };
    }

    // Suggest BotEntity attributes for radar variables (ore., conv., enemy., etc.)
    return {
      from,
      options: ENTITY_PROP_COMPLETIONS,
      validFor: /^\w*$/,
    };
  }

  // Top-level identifier completion (Enums, functions, compass directions)
  const word = context.matchBefore(/[A-Za-z_]\w*/);
  if (!word || (word.from === word.to && !context.explicit)) {
    return null;
  }

  return {
    from: word.from,
    options: TOP_LEVEL_COMPLETIONS,
    validFor: /^\w*$/,
  };
}

const setExecLineEffect = StateEffect.define<number | null>();

const execLineState = StateField.define<number | null>({
  create: () => null,
  update(value, tr) {
    for (const effect of tr.effects) {
      if (effect.is(setExecLineEffect)) {
        return effect.value;
      }
    }
    return value;
  },
});

const execLineDeco = Decoration.line({ class: 'cm-exec-line' });

const execLineDecorations = EditorView.decorations.from(execLineState, (lineNo) => {
  return (view: EditorView): DecorationSet => {
    if (lineNo === null || lineNo < 1 || lineNo > view.state.doc.lines) {
      return Decoration.none;
    }
    const line = view.state.doc.line(lineNo);
    return Decoration.set([execLineDeco.range(line.from)]);
  };
});

class ExecMarker extends GutterMarker {
  toDOM(): HTMLElement {
    const span = document.createElement('span');
    span.className = 'cm-exec-gutter-marker';
    span.textContent = '▶';
    span.title = 'Executing line';
    return span;
  }
}

const execMarkerInstance = new ExecMarker();

const execGutter = gutter({
  class: 'cm-exec-gutter',
  markers(view) {
    const lineNo = view.state.field(execLineState, false);
    if (lineNo === null || lineNo === undefined || lineNo < 1 || lineNo > view.state.doc.lines) {
      return RangeSet.empty;
    }
    const line = view.state.doc.line(lineNo);
    return RangeSet.of([execMarkerInstance.range(line.from)]);
  },
  initialSpacer: () => execMarkerInstance,
});

export interface CodeEditorProps {
  value: string;
  onChange: (value: string) => void;
  activeLine: number | null;
  docKey: string;
  onRunShortcut?: () => void;
}

export const CodeEditor: React.FC<CodeEditorProps> = ({
  value,
  onChange,
  activeLine,
  docKey,
  onRunShortcut,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  const onRunShortcutRef = useRef(onRunShortcut);
  const lastDocKeyRef = useRef<string>(docKey);

  onChangeRef.current = onChange;
  onRunShortcutRef.current = onRunShortcut;

  useEffect(() => {
    if (!containerRef.current) return;

    const runShortcutKeymap = keymap.of([
      {
        key: 'Mod-Enter',
        run: () => {
          onRunShortcutRef.current?.();
          return true;
        },
      },
    ]);

    const updateListener = EditorView.updateListener.of((update) => {
      if (update.docChanged) {
        onChangeRef.current(update.state.doc.toString());
      }
    });

    const state = EditorState.create({
      doc: value,
      extensions: [
        execLineState,
        execLineDecorations,
        execGutter,
        lineNumbers(),
        highlightActiveLineGutter(),
        highlightActiveLine(),
        drawSelection(),
        history(),
        indentOnInput(),
        indentUnit.of('    '),
        bracketMatching(),
        python(),
        autocompletion({
          override: [botPythonCompletions],
          activateOnTyping: true,
          icons: true,
        }),
        oneDark,
        runShortcutKeymap,
        keymap.of([...completionKeymap, ...defaultKeymap, ...historyKeymap, indentWithTab]),
        updateListener,
        EditorView.theme({
          '&': { height: '100%' },
          '.cm-scroller': { overflow: 'auto' },
          '.cm-exec-gutter': { width: '16px', minWidth: '16px' },
        }),
      ],
    });

    const view = new EditorView({
      state,
      parent: containerRef.current,
    });

    viewRef.current = view;
    lastDocKeyRef.current = docKey;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // Intentionally mount editor once; external updates are synchronized below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Synchronize document content when switching bots or applying external edits (reset/insert)
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;

    const currentDoc = view.state.doc.toString();
    const switchedBot = lastDocKeyRef.current !== docKey;
    lastDocKeyRef.current = docKey;

    if (currentDoc !== value) {
      view.dispatch({
        changes: { from: 0, to: currentDoc.length, insert: value },
        selection: switchedBot ? { anchor: 0 } : undefined,
        effects: switchedBot ? setExecLineEffect.of(activeLine) : undefined,
      });
    }
  }, [value, docKey, activeLine]);

  // Synchronize live executing Python line highlight
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;

    const currentExecLine = view.state.field(execLineState, false) ?? null;
    if (currentExecLine !== activeLine) {
      view.dispatch({
        effects: setExecLineEffect.of(activeLine),
      });
    }
  }, [activeLine]);

  return <div ref={containerRef} className="cm-wrapper" />;
};
