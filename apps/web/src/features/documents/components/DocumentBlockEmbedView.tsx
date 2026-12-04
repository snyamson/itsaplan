import { NodeViewWrapper, type NodeViewProps } from '@tiptap/react';
import DocumentBlockEmbed from './DocumentBlockEmbed';

export default function DocumentBlockEmbedView({ node }: NodeViewProps) {
  return (
    <NodeViewWrapper data-type="block-embed" contentEditable={false} className="my-3">
      <DocumentBlockEmbed
        documentId={node.attrs.sourceDocumentId as number | null}
        blockId={node.attrs.sourceBlockId as string | null}
      />
    </NodeViewWrapper>
  );
}
