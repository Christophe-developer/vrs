import { useState, useRef } from 'react';
import api from '../api/axios';
import Swal from 'sweetalert2';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

export default function Reports() {
  const [tab, setTab] = useState('custom');
  const [data, setData] = useState([]);
  const [dailyData, setDailyData] = useState(null);
  const [weeklyData, setWeeklyData] = useState(null);
  const [filters, setFilters] = useState({ start_date: '', end_date: '' });
  const [dailyDate, setDailyDate] = useState(new Date().toISOString().split('T')[0]);
  const [weekYear, setWeekYear] = useState(new Date().getFullYear());
  const [weekNum, setWeekNum] = useState(getWeekNumber(new Date()));
  const printRef = useRef();

  function getWeekNumber(d) {
    const dt = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const dayNum = (dt.getUTCDay() + 6) % 7;
    dt.setUTCDate(dt.getUTCDate() - dayNum + 3);
    const firstThursday = dt.getTime();
    dt.setUTCMonth(0, 1);
    if (dt.getUTCDay() !== 4) {
      dt.setUTCMonth(0, 1 + ((4 - dt.getUTCDay()) + 7) % 7);
    }
    return 1 + Math.ceil((firstThursday - dt.getTime()) / 604800000);
  }

  function getWeekStart(year, week) {
    const d = new Date(Date.UTC(year, 0, 1 + (week - 1) * 7));
    const day = d.getUTCDay();
    const diff = d.getUTCDate() - day + (day === 0 ? -6 : 1);
    return new Date(Date.UTC(year, 0, diff));
  }

  const generateReport = async () => {
    try {
      const params = new URLSearchParams();
      if (filters.start_date) params.append('start_date', filters.start_date);
      if (filters.end_date) params.append('end_date', filters.end_date);
      const res = await api.get(`/reports?${params.toString()}`);
      setData(res.data);
      if (res.data.length === 0) {
        Swal.fire({ icon: 'info', title: 'No records found for the selected period' });
      }
    } catch {
      Swal.fire({ icon: 'error', title: 'Error generating report' });
    }
  };

  const generateDailyReport = async () => {
    try {
      const res = await api.get(`/reports/daily?date=${dailyDate}`);
      setDailyData(res.data);
      if (res.data.records.length === 0) {
        Swal.fire({ icon: 'info', title: 'No records found for this date' });
      }
    } catch {
      Swal.fire({ icon: 'error', title: 'Error generating daily report' });
    }
  };

  const generateWeeklyReport = async () => {
    try {
      const res = await api.get(`/reports/weekly?year=${weekYear}&week=${weekNum}`);
      setWeeklyData(res.data);
      if (res.data.records.length === 0) {
        Swal.fire({ icon: 'info', title: 'No records found for this week' });
      }
    } catch {
      Swal.fire({ icon: 'error', title: 'Error generating weekly report' });
    }
  };

  const handlePrint = () => { window.print(); };

  const handleExportCSV = () => {
    const rows = tab === 'custom' ? data : (tab === 'daily' ? dailyData?.records : weeklyData?.records);
    if (!rows || rows.length === 0) return;
    const headers = Object.keys(rows[0]);
    const csv = [
      headers.join(','),
      ...rows.map(row => headers.map(h => `"${row[h] || ''}"`).join(','))
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vrs_report_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPDF = () => {
    const rows = tab === 'custom' ? data : (tab === 'daily' ? dailyData?.records : weeklyData?.records);
    if (!rows || rows.length === 0) {
      Swal.fire({ icon: 'info', title: 'Generate a report first' });
      return;
    }
    const doc = new jsPDF({ orientation: 'landscape' });
    const cols = ['Customer', 'National ID', 'Phone', 'Plate', 'Vehicle', 'Type',
      'Res.Date', 'Period', 'Res.Status', 'Rental Date', 'Fee', 'Balance', 'Rental Status'];
    const body = rows.map(r => [
      r['Customer Full Name'] || r.CustomerName || '',
      r['Customer National ID'] || r.CustomerNationalId || '',
      r['Customer Phone'] || r.CustomerPhone || '',
      r['Vehicle Plate Number'] || r.Plate_Number || '',
      `${r['Vehicle Brand'] || r.Brand || ''} ${r['Vehicle Model'] || r.Model || ''}`,
      r['Vehicle Type'] || r.Vehicle_Type || '-',
      fmt(r['Reservation Date'] || r.Reservation_Date),
      `${fmt(r['Rental Start Date'] || r.Start_Date)} - ${fmt(r['Rental End Date'] || r.End_Date)}`,
      r['Reservation Status'] || r.Reservation_Status || '',
      fmt(r['Rental Date'] || r.Rental_Date),
      `$${Number(r['Rental Fee'] || r.Rental_Fee).toLocaleString()}`,
      (r['Remaining Balance'] || r.Remaining_Balance) !== null && (r['Remaining Balance'] || r.Remaining_Balance) !== undefined
        ? (Number(r['Remaining Balance'] || r.Remaining_Balance) === 0 ? 'Paid' : `$${Number(r['Remaining Balance'] || r.Remaining_Balance).toLocaleString()}`)
        : '-',
      r['Rental Status'] || r.Rental_Status || '-'
    ]);
    const totalFee = rows.reduce((s, r) => s + Number(r['Rental Fee'] || r.Rental_Fee), 0);
    const totalBal = rows.reduce((s, r) => s + Number(r['Remaining Balance'] || r.Remaining_Balance || 0), 0);
    const period = tab === 'daily' ? `Daily Report: ${dailyDate}` : tab === 'weekly' ? `Week ${weekNum}, ${weekYear}` : filters.start_date || filters.end_date ? `${filters.start_date || '...'} to ${filters.end_date || '...'}` : 'All time';
    autoTable(doc, {
      head: [cols],
      body: [...body, ['', '', '', '', '', '', '', '', '', '', '', '', '']],
      startY: 30,
      styles: { fontSize: 7, cellPadding: 2 },
      headStyles: { fillColor: [59, 130, 246], fontSize: 7, halign: 'center' },
      footStyles: { fillColor: [240, 240, 240] },
      didDrawPage: (d) => {
        doc.setFontSize(14);
        doc.text('Vehicle Rental System - Report', d.settings.margin.left, 15);
        doc.setFontSize(9);
        doc.text(`Period: ${period}  |  Generated: ${new Date().toLocaleString()}`, d.settings.margin.left, 22);
      }
    });
    const finalY = doc.lastAutoTable.finalY || 200;
    doc.setFontSize(9);
    doc.text(`Total Fees: $${totalFee.toLocaleString()}  |  Total Balance: $${totalBal.toLocaleString()}  |  Records: ${rows.length}`,
      doc.internal.pageSize.width / 2, finalY + 10, { align: 'center' });
    doc.save(`vrs_report_${new Date().toISOString().split('T')[0]}.pdf`);
    Swal.fire({ icon: 'success', title: 'PDF Downloaded' });
  };

  const handleExportExcel = () => {
    const rows = tab === 'custom' ? data : (tab === 'daily' ? dailyData?.records : weeklyData?.records);
    if (!rows || rows.length === 0) {
      Swal.fire({ icon: 'info', title: 'Generate a report first' });
      return;
    }
    const mapped = rows.map(r => ({
      'Customer Full Name': r['Customer Full Name'] || r.CustomerName || '',
      'National ID': r['Customer National ID'] || r.CustomerNationalId || '',
      'Phone': r['Customer Phone'] || r.CustomerPhone || '',
      'Plate Number': r['Vehicle Plate Number'] || r.Plate_Number || '',
      'Vehicle': `${r['Vehicle Brand'] || r.Brand || ''} ${r['Vehicle Model'] || r.Model || ''}`,
      'Type': r['Vehicle Type'] || r.Vehicle_Type || '-',
      'Reservation Date': fmt(r['Reservation Date'] || r.Reservation_Date),
      'Start Date': fmt(r['Rental Start Date'] || r.Start_Date),
      'End Date': fmt(r['Rental End Date'] || r.End_Date),
      'Reservation Status': r['Reservation Status'] || r.Reservation_Status || '',
      'Rental Date': fmt(r['Rental Date'] || r.Rental_Date),
      'Rental Fee': Number(r['Rental Fee'] || r.Rental_Fee) || 0,
      'Remaining Balance': (r['Remaining Balance'] || r.Remaining_Balance) !== null && (r['Remaining Balance'] || r.Remaining_Balance) !== undefined ? Number(r['Remaining Balance'] || r.Remaining_Balance) : '-',
      'Rental Status': r['Rental Status'] || r.Rental_Status || '-'
    }));
    const totalFee = mapped.reduce((s, r) => s + Number(r['Rental Fee']), 0);
    const totalBal = mapped.reduce((s, r) => s + (typeof r['Remaining Balance'] === 'number' ? r['Remaining Balance'] : 0), 0);
    mapped.push({ 'Customer Full Name': '', 'National ID': '', 'Phone': '', 'Plate Number': '', 'Vehicle': '', 'Type': '', 'Reservation Date': '', 'Start Date': '', 'End Date': '', 'Reservation Status': '', 'Rental Date': '', 'Rental Fee': '', 'Remaining Balance': '', 'Rental Status': '' });
    mapped.push({ 'Customer Full Name': 'TOTALS', 'National ID': '', 'Phone': '', 'Plate Number': '', 'Vehicle': '', 'Type': '', 'Reservation Date': '', 'Start Date': '', 'End Date': '', 'Reservation Status': '', 'Rental Date': '', 'Rental Fee': totalFee, 'Remaining Balance': totalBal, 'Rental Status': `Records: ${rows.length}` });
    const ws = XLSX.utils.json_to_sheet(mapped);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Report');
    XLSX.writeFile(wb, `vrs_report_${new Date().toISOString().split('T')[0]}.xlsx`);
    Swal.fire({ icon: 'success', title: 'Excel Downloaded' });
  };

  const handleDownloadReport = () => {
    const rows = tab === 'custom' ? data : (tab === 'daily' ? dailyData?.records : weeklyData?.records);
    if (!rows || rows.length === 0) {
      Swal.fire({ icon: 'info', title: 'Generate a report first' });
      return;
    }
    const period = tab === 'daily'
      ? `Daily Report: ${dailyDate}`
      : tab === 'weekly'
        ? `Weekly Report: Week ${weekNum}, ${weekYear}`
        : filters.start_date || filters.end_date
          ? `Period: ${filters.start_date || '...'} to ${filters.end_date || '...'}`
          : 'All time';
    const rowsHtml = rows.map((r, i) => `
      <tr${i % 2 === 0 ? ' style="background:#f8fafc"' : ''}>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0">${r['Customer Full Name'] || r.CustomerName}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0">${r['Customer National ID'] || r.CustomerNationalId}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0">${r['Customer Phone'] || r.CustomerPhone}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0">${r['Vehicle Plate Number'] || r.Plate_Number}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0">${r['Vehicle Brand'] || r.Brand} ${r['Vehicle Model'] || r.Model} (${r['Vehicle Year'] || ''})</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0">${r['Vehicle Type'] || r.Vehicle_Type || '-'}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0">${fmt(r['Reservation Date'] || r.Reservation_Date)}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0">${fmt(r['Rental Start Date'] || r.Start_Date)} - ${fmt(r['Rental End Date'] || r.End_Date)}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0"><span style="background:#e2e8f0;padding:2px 8px;border-radius:10px;font-size:11px">${r['Reservation Status'] || r.Reservation_Status}</span></td>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0">${fmt(r['Rental Date'] || r.Rental_Date)}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:600">$${Number(r['Rental Fee'] || r.Rental_Fee).toLocaleString()}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;text-align:right;color:${Number(r['Remaining Balance'] || r.Remaining_Balance || 0) === 0 ? '#16a34a' : '#d97706'};font-weight:600">${(r['Remaining Balance'] || r.Remaining_Balance) !== null && (r['Remaining Balance'] || r.Remaining_Balance) !== undefined ? (Number(r['Remaining Balance'] || r.Remaining_Balance) === 0 ? 'Paid' : '$'+Number(r['Remaining Balance'] || r.Remaining_Balance).toLocaleString()) : '-'}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0">${r['Rental Status'] || r.Rental_Status || '-'}</td>
      </tr>`).join('');

    const totalFee = rows.reduce((s, r) => s + Number(r['Rental Fee'] || r.Rental_Fee), 0);
    const totalBal = rows.reduce((s, r) => s + Number(r['Remaining Balance'] || r.Remaining_Balance || 0), 0);
    const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><title>VRS Report</title>
<style>
  body { font-family:'Segoe UI',Arial,sans-serif; margin:0; padding:20px; color:#1a202c; }
  .header { text-align:center; margin-bottom:20px; padding-bottom:15px; border-bottom:3px solid #1a202c; }
  .header h1 { margin:0; font-size:22px; }
  .header p { margin:3px 0; color:#718096; font-size:13px; }
  table { width:100%; border-collapse:collapse; font-size:12px; }
  th { background:#1a202c; color:white; padding:10px; text-align:left; font-size:11px; text-transform:uppercase; letter-spacing:0.5px; }
  .footer { margin-top:20px; padding-top:10px; border-top:2px solid #e2e8f0; text-align:right; font-size:14px; font-weight:700; }
</style></head>
<body>
<div class="header">
  <h1>Vehicle Rental System - Report</h1>
  <p>${period}</p>
  <p>Generated: ${new Date().toLocaleString()}</p>
</div>
<table>
  <thead><tr>
    <th>Customer</th><th>National ID</th><th>Phone</th><th>Plate</th><th>Vehicle</th>
    <th>Type</th><th>Res. Date</th><th>Rental Period</th><th>Res. Status</th>
    <th>Rental Date</th><th>Fee</th><th>Balance</th><th>Rental Status</th>
  </tr></thead>
  <tbody>${rowsHtml}</tbody>
</table>
<div class="footer">Total Rental Fees: $${totalFee.toLocaleString()} | Total Remaining: $${totalBal.toLocaleString()} | Records: ${rows.length}</div>
</body></html>`;

    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vrs_report_${new Date().toISOString().split('T')[0]}.html`;
    a.click();
    URL.revokeObjectURL(url);
    Swal.fire({ icon: 'success', title: 'Report Downloaded' });
  };

  const fmt = (d) => d ? new Date(d).toLocaleDateString() : '-';
  const dayNames = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];

  const summaryCard = (label, value, color) => (
    <div className="bg-white rounded-xl shadow-sm border border-zinc-200 p-4">
      <p className="text-xs text-zinc-500 uppercase tracking-wider mb-1">{label}</p>
      <p className={`text-2xl font-bold ${color}`}>{value}</p>
    </div>
  );

  const weekDays = weeklyData ? (() => {
    const start = getWeekStart(weeklyData.year, weeklyData.week);
    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(start);
      d.setDate(d.getDate() + i);
      const dateStr = d.toISOString().split('T')[0];
      const dayData = weeklyData.daily.find(x => {
        const xd = x.day instanceof Date ? x.day.toISOString().split('T')[0] : x.day;
        return xd === dateStr;
      });
      days.push({ date: dateStr, dayName: dayNames[i], count: dayData?.count || 0, fees: dayData?.fees || 0 });
    }
    return days;
  })() : [];

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <h1 className="text-2xl md:text-3xl font-bold text-zinc-800">Reports</h1>
        <div className="flex gap-2">
          <button onClick={handleDownloadReport} className="px-5 py-2.5 bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-700 hover:to-emerald-800 text-white rounded-xl text-sm font-semibold cursor-pointer transition-all shadow-sm no-print">📥 Download Report</button>
        </div>
      </div>

      <div className="flex gap-1 mb-5 no-print">
        {['custom', 'daily', 'weekly'].map(t => (
          <button key={t} onClick={() => setTab(t)} className={`px-5 py-2.5 rounded-t-xl text-sm font-semibold cursor-pointer transition-all capitalize ${tab === t ? 'bg-white text-blue-600 shadow-sm border border-b-white border-zinc-200' : 'bg-zinc-100 text-zinc-500 hover:bg-zinc-200 border border-transparent'}`}>
            {t === 'custom' ? 'Custom Range' : t === 'daily' ? 'Daily Report' : 'Weekly Report'}
          </button>
        ))}
      </div>

      {tab === 'custom' && (
        <div className="bg-white rounded-xl shadow-sm border border-zinc-200 p-5 mb-5 no-print">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
            <div>
              <label className="block text-sm font-semibold text-zinc-700 mb-1">Start Date</label>
              <input type="date" value={filters.start_date} onChange={e => setFilters({...filters, start_date: e.target.value})} className="w-full px-3 py-2.5 border-2 border-zinc-200 rounded-xl text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none transition-all" />
            </div>
            <div>
              <label className="block text-sm font-semibold text-zinc-700 mb-1">End Date</label>
              <input type="date" value={filters.end_date} onChange={e => setFilters({...filters, end_date: e.target.value})} className="w-full px-3 py-2.5 border-2 border-zinc-200 rounded-xl text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none transition-all" />
            </div>
            <div>
              <button onClick={generateReport} className="w-full px-4 py-2.5 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white rounded-xl text-sm font-semibold cursor-pointer transition-all shadow-sm">Generate Report</button>
            </div>
          </div>
        </div>
      )}

      {tab === 'daily' && (
        <div className="bg-white rounded-xl shadow-sm border border-zinc-200 p-5 mb-5 no-print">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
            <div>
              <label className="block text-sm font-semibold text-zinc-700 mb-1">Select Date</label>
              <input type="date" value={dailyDate} onChange={e => setDailyDate(e.target.value)} className="w-full px-3 py-2.5 border-2 border-zinc-200 rounded-xl text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none transition-all" />
            </div>
            <div className="sm:col-span-2">
              <button onClick={generateDailyReport} className="w-full px-4 py-2.5 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white rounded-xl text-sm font-semibold cursor-pointer transition-all shadow-sm">Generate Daily Report</button>
            </div>
          </div>
        </div>
      )}

      {tab === 'weekly' && (
        <div className="bg-white rounded-xl shadow-sm border border-zinc-200 p-5 mb-5 no-print">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
            <div>
              <label className="block text-sm font-semibold text-zinc-700 mb-1">Year</label>
              <input type="number" value={weekYear} onChange={e => setWeekYear(Number(e.target.value))} className="w-full px-3 py-2.5 border-2 border-zinc-200 rounded-xl text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none transition-all" />
            </div>
            <div>
              <label className="block text-sm font-semibold text-zinc-700 mb-1">Week Number</label>
              <input type="number" min={1} max={53} value={weekNum} onChange={e => setWeekNum(Number(e.target.value))} className="w-full px-3 py-2.5 border-2 border-zinc-200 rounded-xl text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none transition-all" />
            </div>
            <div>
              <button onClick={generateWeeklyReport} className="w-full px-4 py-2.5 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white rounded-xl text-sm font-semibold cursor-pointer transition-all shadow-sm">Generate Weekly Report</button>
            </div>
          </div>
        </div>
      )}

      {tab === 'daily' && dailyData && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-5">
            {summaryCard('Total Reservations', dailyData.summary.total_reservations, 'text-blue-600')}
            {summaryCard('Active Rentals', dailyData.summary.active_rentals, 'text-amber-600')}
            {summaryCard('Total Fees', `$${Number(dailyData.summary.total_fees).toLocaleString()}`, 'text-emerald-600')}
            {summaryCard('Collected Fees', `$${Number(dailyData.summary.collected_fees).toLocaleString()}`, 'text-violet-600')}
          </div>
          <div className="flex gap-2 mb-4 text-sm text-zinc-500">
            <span className="px-3 py-1 bg-blue-100 text-blue-700 rounded-lg font-medium">{dailyData.date}</span>
            <span className="px-3 py-1 bg-zinc-100 rounded-lg">{dailyData.summary.confirmed} confirmed</span>
            <span className="px-3 py-1 bg-zinc-100 rounded-lg">{dailyData.summary.pending} pending</span>
          </div>
        </>
      )}

      {tab === 'weekly' && weeklyData && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-5">
            {summaryCard('Total Reservations', weeklyData.summary.total_reservations, 'text-blue-600')}
            {summaryCard('Active Rentals', weeklyData.summary.active_rentals, 'text-amber-600')}
            {summaryCard('Customers Served', weeklyData.summary.total_customers, 'text-emerald-600')}
            {summaryCard('Total Fees', `$${Number(weeklyData.summary.total_fees).toLocaleString()}`, 'text-violet-600')}
          </div>
          <div className="flex gap-2 mb-4 text-sm text-zinc-500 items-center">
            <span className="px-3 py-1 bg-blue-100 text-blue-700 rounded-lg font-medium">Week {weeklyData.week}, {weeklyData.year}</span>
            <span className="text-zinc-400">{weeklyData.start_date} → {weeklyData.end_date}</span>
            <span className="px-3 py-1 bg-zinc-100 rounded-lg">Vehicles: {weeklyData.summary.total_vehicles}</span>
          </div>
          {weekDays.length > 0 && (
            <div className="bg-white rounded-xl shadow-sm border border-zinc-200 p-5 mb-5">
              <h3 className="text-sm font-semibold text-zinc-700 mb-3">Daily Breakdown</h3>
              <div className="grid grid-cols-7 gap-2">
                {weekDays.map(day => (
                  <div key={day.date} className={`rounded-lg p-3 text-center ${day.count > 0 ? 'bg-blue-50 border border-blue-200' : 'bg-zinc-50 border border-zinc-200'}`}>
                    <p className="text-xs text-zinc-500 font-medium">{day.dayName.slice(0, 3)}</p>
                    <p className="text-lg font-bold mt-1">{day.count}</p>
                    <p className="text-xs text-zinc-500">{day.count === 0 ? '-' : `$${Number(day.fees).toLocaleString()}`}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {tab === 'custom' && data.length > 0 && (
        <div className="bg-white rounded-xl shadow-sm border border-zinc-200 overflow-x-auto" ref={printRef}>
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-zinc-50 text-zinc-600 uppercase tracking-wider">
                <th className="text-left px-3 py-2.5 font-semibold whitespace-nowrap">Customer Full Name</th>
                <th className="text-left px-3 py-2.5 font-semibold whitespace-nowrap">National ID</th>
                <th className="text-left px-3 py-2.5 font-semibold whitespace-nowrap">Phone</th>
                <th className="text-left px-3 py-2.5 font-semibold whitespace-nowrap">Plate Number</th>
                <th className="text-left px-3 py-2.5 font-semibold whitespace-nowrap">Brand</th>
                <th className="text-left px-3 py-2.5 font-semibold whitespace-nowrap">Model</th>
                <th className="text-left px-3 py-2.5 font-semibold whitespace-nowrap">Year</th>
                <th className="text-left px-3 py-2.5 font-semibold whitespace-nowrap">Type</th>
                <th className="text-left px-3 py-2.5 font-semibold whitespace-nowrap">Res. Date</th>
                <th className="text-left px-3 py-2.5 font-semibold whitespace-nowrap">Rental Start</th>
                <th className="text-left px-3 py-2.5 font-semibold whitespace-nowrap">Rental End</th>
                <th className="text-left px-3 py-2.5 font-semibold whitespace-nowrap">Res. Status</th>
                <th className="text-left px-3 py-2.5 font-semibold whitespace-nowrap">Rental Date</th>
                <th className="text-left px-3 py-2.5 font-semibold whitespace-nowrap">Rental Fee</th>
                <th className="text-left px-3 py-2.5 font-semibold whitespace-nowrap">Balance</th>
                <th className="text-left px-3 py-2.5 font-semibold whitespace-nowrap">Rental Status</th>
              </tr>
            </thead>
            <tbody>
              {data.map((row, i) => (
                <tr key={i} className="border-t border-zinc-200 hover:bg-gray-50">
                  <td className="px-3 py-2 whitespace-nowrap">{row['Customer Full Name']}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{row['Customer National ID']}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{row['Customer Phone']}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{row['Vehicle Plate Number']}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{row['Vehicle Brand']}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{row['Vehicle Model']}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{row['Vehicle Year']}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{row['Vehicle Type'] || '-'}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{fmt(row['Reservation Date'])}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{fmt(row['Rental Start Date'])}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{fmt(row['Rental End Date'])}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{row['Reservation Status']}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{fmt(row['Rental Date'])}</td>
                  <td className="px-3 py-2 whitespace-nowrap">${Number(row['Rental Fee']).toLocaleString()}</td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    {row['Remaining Balance'] !== null && row['Remaining Balance'] !== undefined ? (
                      <span className={Number(row['Remaining Balance']) === 0 ? 'text-green-600 font-semibold' : 'text-orange-600 font-semibold'}>
                        {Number(row['Remaining Balance']) === 0 ? 'Paid' : `$${Number(row['Remaining Balance']).toLocaleString()}`}
                      </span>
                    ) : '-'}
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">{row['Rental Status'] || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'daily' && dailyData && dailyData.records.length > 0 && (
        <div className="bg-white rounded-xl shadow-sm border border-zinc-200 overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-zinc-50 text-zinc-600 uppercase tracking-wider">
                <th className="text-left px-3 py-2.5 font-semibold">Customer</th>
                <th className="text-left px-3 py-2.5 font-semibold">National ID</th>
                <th className="text-left px-3 py-2.5 font-semibold">Phone</th>
                <th className="text-left px-3 py-2.5 font-semibold">Plate</th>
                <th className="text-left px-3 py-2.5 font-semibold">Vehicle</th>
                <th className="text-left px-3 py-2.5 font-semibold">Res. Status</th>
                <th className="text-left px-3 py-2.5 font-semibold">Rental Status</th>
                <th className="text-left px-3 py-2.5 font-semibold">Fee</th>
                <th className="text-left px-3 py-2.5 font-semibold">Balance</th>
              </tr>
            </thead>
            <tbody>
              {dailyData.records.map((r, i) => (
                <tr key={i} className="border-t border-zinc-200 hover:bg-gray-50">
                  <td className="px-3 py-2 whitespace-nowrap font-medium">{r.CustomerName}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{r.CustomerNationalId}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{r.CustomerPhone}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{r.Plate_Number}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{r.Brand} {r.Model}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{r.Reservation_Status}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{r.Rental_Status || '-'}</td>
                  <td className="px-3 py-2 whitespace-nowrap">${Number(r.Rental_Fee).toLocaleString()}</td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    {r.Remaining_Balance !== null && r.Remaining_Balance !== undefined ? (
                      <span className={Number(r.Remaining_Balance) === 0 ? 'text-green-600 font-semibold' : 'text-orange-600 font-semibold'}>
                        {Number(r.Remaining_Balance) === 0 ? 'Paid' : `$${Number(r.Remaining_Balance).toLocaleString()}`}
                      </span>
                    ) : '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'weekly' && weeklyData && weeklyData.records.length > 0 && (
        <div className="bg-white rounded-xl shadow-sm border border-zinc-200 overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-zinc-50 text-zinc-600 uppercase tracking-wider">
                <th className="text-left px-3 py-2.5 font-semibold">Customer</th>
                <th className="text-left px-3 py-2.5 font-semibold">National ID</th>
                <th className="text-left px-3 py-2.5 font-semibold">Phone</th>
                <th className="text-left px-3 py-2.5 font-semibold">Plate</th>
                <th className="text-left px-3 py-2.5 font-semibold">Vehicle</th>
                <th className="text-left px-3 py-2.5 font-semibold">Start</th>
                <th className="text-left px-3 py-2.5 font-semibold">End</th>
                <th className="text-left px-3 py-2.5 font-semibold">Res. Status</th>
                <th className="text-left px-3 py-2.5 font-semibold">Rental Status</th>
                <th className="text-left px-3 py-2.5 font-semibold">Fee</th>
              </tr>
            </thead>
            <tbody>
              {weeklyData.records.map((r, i) => (
                <tr key={i} className="border-t border-zinc-200 hover:bg-gray-50">
                  <td className="px-3 py-2 whitespace-nowrap font-medium">{r.CustomerName}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{r.CustomerNationalId}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{r.CustomerPhone}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{r.Plate_Number}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{r.Brand} {r.Model}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{fmt(r.Start_Date)}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{fmt(r.End_Date)}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{r.Reservation_Status}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{r.Rental_Status || '-'}</td>
                  <td className="px-3 py-2 whitespace-nowrap">${Number(r.Rental_Fee).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
