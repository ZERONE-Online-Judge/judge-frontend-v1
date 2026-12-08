import type { SubmissionTemplateKind } from '@zoj/code-editor';
import type { Contest } from './types';

export type ContestEditorTools = Pick<
  Contest,
  'lsp_enabled' | 'basic_io_template_enabled' | 'fast_io_template_enabled'
>;

export function contestEditorTools(contest?: ContestEditorTools) {
  const templateKinds: SubmissionTemplateKind[] = [];
  if (contest?.basic_io_template_enabled !== false) templateKinds.push('basic');
  if (contest?.fast_io_template_enabled !== false) templateKinds.push('fast');
  return { lspEnabled: contest?.lsp_enabled !== false, templateKinds };
}
