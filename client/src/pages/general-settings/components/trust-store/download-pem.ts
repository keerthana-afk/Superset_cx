export const downloadPemFile = (content: string, filename: string) => {
  const blob = new Blob([content], {
    type: "application/x-pem-file;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download =
    filename.endsWith(".pem") ||
    filename.endsWith(".crt") ||
    filename.endsWith(".cer")
      ? filename
      : `${filename}.pem`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};
