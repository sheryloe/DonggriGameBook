export function isPart1AssetChapter(chapterId: string | null | undefined): boolean {
  return /^CH0[1-5]$/u.test(String(chapterId ?? ""));
}
