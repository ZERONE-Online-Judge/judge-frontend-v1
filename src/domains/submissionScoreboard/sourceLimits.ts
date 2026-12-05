/** Shared executable-source contract: 1MiB of UTF-8, distinct from authoring files. */
export const SUBMISSION_SOURCE_LIMIT = 1024 * 1024;
export const SOURCE_LIMIT_MESSAGE =
  '소스 코드는 UTF-8 기준 1 MiB까지 제출할 수 있습니다.';

/** Only trusted local validation messages may bypass generic API error copy. */
export class SourceValidationError extends Error {}

export function sourceBytes(source: string): number {
  return new TextEncoder().encode(source).byteLength;
}

export function checkSubmissionSource(source: string): string | null {
  return sourceBytes(source) > SUBMISSION_SOURCE_LIMIT
    ? SOURCE_LIMIT_MESSAGE
    : null;
}

export async function readSubmissionFile(file: File): Promise<string> {
  if (file.size > SUBMISSION_SOURCE_LIMIT)
    throw new SourceValidationError(SOURCE_LIMIT_MESSAGE);
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(
      await file.arrayBuffer(),
    );
  } catch {
    throw new SourceValidationError('UTF-8 텍스트 소스 파일을 선택해 주세요.');
  }
  if (text.includes('\0'))
    throw new SourceValidationError('텍스트 소스 파일을 선택해 주세요.');
  const error = checkSubmissionSource(text);
  if (error) throw new SourceValidationError(error);
  return text;
}
