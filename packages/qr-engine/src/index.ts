export {
  OUTER_SHAPES,
  qrDesignSchema,
  type QrDesignConfig,
  type QrExportFormat,
} from "./types";
export {
  renderQrSvg,
  renderQrEps,
  renderQrPdf,
  buildUnionedSquarePath,
  type PdfPrepressOptions,
} from "./renderer";
export {
  analyzeQrConfidence,
  computeContrastRatio,
  type QrConfidenceReport,
} from "./confidence";
export { renderCalibrationProofSheetPdf } from "./proof-sheet";
export {
  renderBulkPrintSheetPdf,
  type PrintSheetItem,
  type PrintSheetOptions,
} from "./print-sheet";
