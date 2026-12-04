import { NodeViewWrapper, useEditorState, type NodeViewProps } from '@tiptap/react';
import { DatabaseBlock } from '@/cloud';

export default function DocumentDatabaseView({ node, editor, updateAttributes }: NodeViewProps) {
  const editable = useEditorState({ editor, selector: (state) => state.editor.isEditable });

  return (
    <NodeViewWrapper data-type="database" contentEditable={false} className="my-3">
      <DatabaseBlock
        databaseId={node.attrs.databaseId as number | null}
        viewId={node.attrs.viewId as number | null}
        editable={editable}
        onViewChange={(viewId) => updateAttributes({ viewId })}
      />
    </NodeViewWrapper>
  );
}
