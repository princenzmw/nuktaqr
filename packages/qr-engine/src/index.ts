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
  PRINT_SHEET_PRESETS,
  getPrintSheetPreset,
  isPrintSheetPresetName,
  renderBulkPrintSheetPdf,
  type PrintSheetItem,
  type PrintSheetOptions,
  type PrintSheetPreset,
  type PrintSheetPresetName,
} from "./print-sheet";
