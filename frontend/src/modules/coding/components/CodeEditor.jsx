import CodeMirror from '@uiw/react-codemirror';
import { python } from '@codemirror/lang-python';
import { javascript } from '@codemirror/lang-javascript';
import { java } from '@codemirror/lang-java';
import { cpp } from '@codemirror/lang-cpp';
import { oneDark } from '@codemirror/theme-one-dark';

const langExtensions = {
  python: python(),
  javascript: javascript(),
  java: java(),
  cpp: cpp(),
};

export default function CodeEditor({ code, language, onChange }) {
  return (
    <div style={{ height: '100%', overflow: 'hidden' }}>
      <CodeMirror
        value={code}
        height="100%"
        theme={oneDark}
        extensions={[langExtensions[language] || python()]}
        onChange={onChange}
        basicSetup={{
          lineNumbers: true,
          foldGutter: false,
          autocompletion: true,
          bracketMatching: true,
          closeBrackets: true,
          indentOnInput: true,
          tabSize: 4,
        }}
        style={{ height: '100%', fontSize: '14px', fontFamily: "'JetBrains Mono', monospace" }}
      />
    </div>
  );
}
