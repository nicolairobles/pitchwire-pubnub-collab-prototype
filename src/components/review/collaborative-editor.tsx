"use client";

import { useEffect } from "react";
import { Bold, Italic, List, ListOrdered, Pilcrow } from "lucide-react";
import { Editor, EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Collaboration from "@tiptap/extension-collaboration";
import * as Y from "yjs";

interface CollaborativeEditorProps {
  ydoc: Y.Doc;
  initialHtml: string;
  shouldSeedDocument: boolean;
  onEditorReady: (editor: Editor | null) => void;
  onDocumentSeeded: (editor: Editor) => void;
}

export function CollaborativeEditor({
  ydoc,
  initialHtml,
  shouldSeedDocument,
  onEditorReady,
  onDocumentSeeded
}: CollaborativeEditorProps) {
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        undoRedo: false
      }),
      Collaboration.configure({
        document: ydoc
      })
    ],
    editorProps: {
      attributes: {
        class:
          "review-editor prose-focus"
      }
    }
  });

  useEffect(() => {
    onEditorReady(editor ?? null);
    return () => onEditorReady(null);
  }, [editor, onEditorReady]);

  useEffect(() => {
    if (!editor || !shouldSeedDocument) return;
    const hasContent = editor.getText().trim().length > 0;
    if (!hasContent) {
      editor.commands.setContent(initialHtml);
      onDocumentSeeded(editor);
    }
  }, [editor, initialHtml, onDocumentSeeded, shouldSeedDocument]);

  if (!editor) {
    return <div className="editor-loading">Preparing review room</div>;
  }

  return (
    <section className="editor-shell" aria-label="Collaborative release editor">
      <div className="editor-toolbar" aria-label="Editor toolbar">
        <ToolbarButton
          label="Bold"
          active={editor.isActive("bold")}
          onClick={() => editor.chain().focus().toggleBold().run()}
        >
          <Bold size={16} />
        </ToolbarButton>
        <ToolbarButton
          label="Italic"
          active={editor.isActive("italic")}
          onClick={() => editor.chain().focus().toggleItalic().run()}
        >
          <Italic size={16} />
        </ToolbarButton>
        <ToolbarButton
          label="Paragraph"
          active={editor.isActive("paragraph")}
          onClick={() => editor.chain().focus().setParagraph().run()}
        >
          <Pilcrow size={16} />
        </ToolbarButton>
        <ToolbarButton
          label="Bullet list"
          active={editor.isActive("bulletList")}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
        >
          <List size={16} />
        </ToolbarButton>
        <ToolbarButton
          label="Numbered list"
          active={editor.isActive("orderedList")}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
        >
          <ListOrdered size={16} />
        </ToolbarButton>
      </div>
      <EditorContent editor={editor} />
    </section>
  );
}

function ToolbarButton({
  label,
  active,
  onClick,
  children
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      className={active ? "tool-button active" : "tool-button"}
      onClick={onClick}
      aria-label={label}
      title={label}
    >
      {children}
    </button>
  );
}
