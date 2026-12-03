export interface TextFileWrite {
  path: string;
  text: string;
}
export interface TextTransactionOptions {
  isCurrent?: () => boolean;
  commit?: () => void;
}
