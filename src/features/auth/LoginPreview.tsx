import React from "react";

export default function LoginPreview() {
  return (
    <div className="login-preview">
      <div>
        <div className="preview-label">BACKEND ENGINEERING</div>
        <h2>개념 하나 더,<br />개발력 <span>+1</span></h2>
      </div>
      <div className="login-editor" aria-hidden="true">
        <div className="editor-title">Developer.java</div>
        <pre><code>
          <span className="editor-context"><b>public class</b> <i>Developer</i> {"{"}</span>
          <span className="editor-context" />
          <span>{"    "}<b>void</b> <em>grow</em>() {"{"}</span>
          <span>{"        "}<em>learn</em>();</span>
          <span>{"        "}<em>build</em>();</span>
          <span>{"        "}<em>share</em>();</span>
          <span>{"    }"}</span>
          <span className="editor-context">{"}"}</span>
        </code></pre>
      </div>
    </div>
  );
}
