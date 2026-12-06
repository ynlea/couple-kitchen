/** Single source of truth for the max accepted upload size (multer limit + service validation must stay in sync). */
export const MAX_UPLOAD_SIZE_BYTES = 10 * 1024 * 1024

/** JSON body limit allowing a 10 MB Base64 image (~13.34 MB) plus JSON-RPC envelope overhead. */
export const MAX_JSON_BODY_LIMIT = '15mb'
