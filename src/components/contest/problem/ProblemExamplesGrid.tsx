import { StatementExamples } from '@zoj/problem-workspace-ui';
import type {
  ProblemAsset,
  ProblemExample,
} from '@/domains/problemManagement/types';
import MarkdownPreview from '@/shared/ui/MarkdownPreview';
import { SvgIcon } from '@/utils/Icons';

type ProblemExamplesGridProps = {
  assets?: ProblemAsset[];
  examples: ProblemExample[];
};

export default function ProblemExamplesGrid({
  assets = [],
  examples,
}: ProblemExamplesGridProps) {
  return (
    <StatementExamples
      examples={examples}
      copyIcon={<SvgIcon name="clipboard" size={14} />}
      renderNote={(note) => (
        <MarkdownPreview assets={assets} statement={note} />
      )}
    />
  );
}
