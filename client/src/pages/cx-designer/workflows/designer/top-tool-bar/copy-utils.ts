/**
 * Generates the URL and copies it to clipboard.
 * @param id - The unique ID of the chat/flow
 * @param routePath - The route prefix (default: '/external-chat/')
 * @param versionId - Optional published version ID. When supplied the URL
 *                    includes a `?version=<id>` query param so each published
 *                    version gets its own unique, stable Chat URL.
 */
export const copyChatUrlToClipboard = async (
  id: string,
  routePath: string,
  versionId?: string | number,
): Promise<boolean> => {
  if (!id) {
    console.error("No ID provided for Copy URL");
    return false;
  }

  const base = `${window.location.origin}${routePath}${id}`;
  const fullUrl = versionId ? `${base}?version=${versionId}` : base;

  try {
    // Try modern clipboard API
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(fullUrl);
    } else {
      // Fallback for HTTP / insecure origins
      const textarea = document.createElement("textarea");
      textarea.value = fullUrl;
      textarea.style.position = "fixed";
      textarea.style.left = "-999999px";

      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();

      document.execCommand("copy");
      textarea.remove();
    }

    return true;
  } catch (err) {
    console.error("Failed to copy text:", err);
    return false;
  }
};
