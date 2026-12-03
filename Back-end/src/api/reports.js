const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const Setting = require('../models/Setting');
const { ROLES } = require('../config/constants');
const { authenticate, authorize } = require('../middleware/auth');
const { buildReport, REPORT_TYPES } = require('../services/reports');
const { toExcel, toPdf, exportMovementExcel } = require('../services/export');
const { logActivity } = require('../utils/activity');

const router = express.Router();
router.use(authenticate, authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN, 'reports.view'));

router.get('/types', (req, res) => res.json({ items: Object.entries(REPORT_TYPES).map(([key, label]) => ({ key, label })) }));

router.get(
  '/export/movement-excel',
  asyncHandler(async (req, res) => {
    const settings = await Setting.get();
    await exportMovementExcel(req.query, settings, res);
    await logActivity(req, 'REPORT_EXPORT', { entity: 'Report', meta: { type: 'movement-excel', format: 'xlsx' } });
  })
);

router.get(
  '/:type',
  asyncHandler(async (req, res) => {
    const settings = await Setting.get();
    const format = req.query.format;
    const exporting = format === 'xlsx' || format === 'pdf';
    const report = await buildReport(req.params.type, req.query, settings, { maxRows: exporting ? 50000 : 2000 });
    if (!exporting) return res.json(report);

    const now = new Date();
    const dd = String(now.getDate()).padStart(2, '0');
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const yyyy = now.getFullYear();
    const stamp = `${dd}-${mm}-${yyyy}`;

    let filename = `${req.params.type}-report-${stamp}`;
    if (req.params.type === 'shift-wise-movement') {
      filename = `Shift_Wise_Bus_Report_${report.selectedDate || stamp}`;
    } else if (req.params.type === 'capacity') {
      filename = `Bus_Capacity_Report_${stamp}`;
    } else if (req.params.type === 'daily' || req.params.type === 'bus-history') {
      filename = `Bus_Movement_Report_${stamp}`;
    }

    await logActivity(req, 'REPORT_EXPORT', { entity: 'Report', meta: { type: req.params.type, format, rows: report.rows.length } });
    if (format === 'xlsx') return toExcel(report, settings, res, filename);
    return toPdf(report, settings, res, filename);
  })
);

module.exports = router;
