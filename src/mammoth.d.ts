declare module 'mammoth/mammoth.browser.min.js' {
  interface Picture {
    contentType: string;
    readAsBase64String(): Promise<string>;
  }
  const mammoth: {
    convertToHtml(
      input: { arrayBuffer: ArrayBuffer },
      options?: { styleMap?: string[]; convertImage?: unknown },
    ): Promise<{ value: string; messages: { type: string; message: string }[] }>;
    images: { imgElement(read: (picture: Picture) => Promise<Record<string, string>>): unknown };
  };
  export default mammoth;
}
