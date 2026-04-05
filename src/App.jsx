import { useEffect, useMemo, useState } from "react";
import Papa from "papaparse";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  LineChart,
  Line,
  ResponsiveContainer,
  Cell,
  Legend,
} from "recharts";
import "./App.css";

const formatEuro = (value) =>
  new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);

const formatAxisEuro = (value) => {
  if (value >= 1000000) return `€${(value / 1000000).toFixed(1)}M`;
  if (value >= 1000) return `€${(value / 1000).toFixed(0)}k`;
  return `€${value}`;
};

function MoneyTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;

  const item = payload[0];
  const title = item?.payload?.name || label || "Value";
  const value = item?.value ?? 0;

  return (
    <div className="tooltipBox">
      <div className="tooltipTitle">{title}</div>
      <div className="tooltipValue">€{formatEuro(value)}</div>
    </div>
  );
}

function App() {
  const [data, setData] = useState([]);

  useEffect(() => {
    fetch("/data.csv")
      .then((res) => res.text())
      .then((csv) => {
        Papa.parse(csv, {
          header: true,
          skipEmptyLines: true,
          transformHeader: (header) => header.trim(),
          complete: (result) => {
            const cleaned = result.data
              .map((item) => {
                const rawPrice =
                  item.order_value_EUR ??
                  item.cost ??
                  item["order value EUR"] ??
                  "0";

                const price = Number(String(rawPrice).replace(/[^0-9.-]/g, ""));

                return {
                  country: String(item.country ?? "").trim(),
                  category: String(item.category ?? "").trim(),
                  device: String(item.device_type ?? "").trim(),
                  date: String(item.date ?? "").trim(),
                  price: Number.isFinite(price) ? price : 0,
                };
              })
              .filter((row) => row.country && row.category && row.device);

            setData(cleaned);
          },
        });
      });
  }, []);

  const totalOrders = data.length;

  const avgSales = totalOrders
    ? data.reduce((sum, item) => sum + item.price, 0) / totalOrders
    : 0;

  const uniqueCountries = new Set(data.map((item) => item.country)).size;

  const monthlySales = useMemo(() => {
    const grouped = new Map();

    data.forEach((item) => {
      const parts = item.date.split("/");
      if (parts.length !== 3) return;

      const month = Number(parts[0]);
      const year = Number(parts[2]);
      if (!month || !year) return;

      const key = `${year}-${String(month).padStart(2, "0")}`;
      const label = new Date(year, month - 1, 1).toLocaleString("en-US", {
        month: "short",
        year: "numeric",
      });

      const current = grouped.get(key) || {
        key,
        name: label,
        sales: 0,
      };

      current.sales += item.price;
      grouped.set(key, current);
    });

    return Array.from(grouped.values()).sort((a, b) =>
      a.key.localeCompare(b.key),
    );
  }, [data]);

  const categorySales = useMemo(() => {
    const grouped = new Map();

    data.forEach((item) => {
      grouped.set(
        item.category,
        (grouped.get(item.category) || 0) + item.price,
      );
    });

    return Array.from(grouped, ([name, sales]) => ({ name, sales }))
      .sort((a, b) => b.sales - a.sales)
      .slice(0, 10);
  }, [data]);

  const deviceSales = useMemo(() => {
    const grouped = new Map();

    data.forEach((item) => {
      grouped.set(item.device, (grouped.get(item.device) || 0) + item.price);
    });

    return Array.from(grouped, ([name, sales]) => ({ name, sales })).sort(
      (a, b) => b.sales - a.sales,
    );
  }, [data]);

  const countrySales = useMemo(() => {
    const grouped = new Map();

    data.forEach((item) => {
      grouped.set(item.country, (grouped.get(item.country) || 0) + item.price);
    });

    return Array.from(grouped, ([name, sales]) => ({ name, sales }))
      .sort((a, b) => b.sales - a.sales)
      .slice(0, 5);
  }, [data]);

  const topCategory = categorySales[0]?.name || "-";
  const topCountry = countrySales[0]?.name || "-";
  const topDevice = deviceSales[0]?.name || "-";

  const peakMonth =
    monthlySales.reduce((best, item) => {
      if (!best || item.sales > best.sales) return item;
      return best;
    }, null)?.name || "-";

  const tableRows = [...data].sort((a, b) => b.price - a.price).slice(0, 10);

  const pieColors = ["#2e7d32", "#4caf50", "#81c784"];

  return (
    <div className="page">
      <div className="dashboard">
        <header className="header">
          <div className="logoMark" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>

          <div className="headerText">
            <p className="eyebrow">Interactive sales analytics</p>
            <h1>Sales Dashboard</h1>
          </div>
        </header>

        <section className="kpiGrid">
          <article className="kpiCard">
            <span className="kpiLabel">Total Orders</span>
            <strong className="kpiValue">{totalOrders.toLocaleString()}</strong>
          </article>

          <article className="kpiCard">
            <span className="kpiLabel">Average Sales</span>
            <strong className="kpiValue">€{formatEuro(avgSales)}</strong>
          </article>

          <article className="kpiCard">
            <span className="kpiLabel">Unique Countries</span>
            <strong className="kpiValue">{uniqueCountries}</strong>
          </article>

          <article className="kpiCard">
            <span className="kpiLabel">Top Category</span>
            <strong className="kpiValue">{topCategory}</strong>
          </article>
        </section>

        <section className="dashboardGrid">
          <article className="panel span12">
            <h3>Monthly Sales Trend</h3>
            <div className="chartBox largeChart">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={monthlySales}
                  margin={{ top: 15, right: 30, left: 10, bottom: 10 }}
                >
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" tickLine={false} minTickGap={30} />
                  <YAxis width={100} tickFormatter={formatAxisEuro} />
                  <Tooltip content={<MoneyTooltip />} />
                  <Line
                    type="monotone"
                    dataKey="sales"
                    stroke="#2e7d32"
                    strokeWidth={3}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </article>

          <article className="panel span4">
            <h3>Sales by Category</h3>
            <div className="chartBox categoryChartBox">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={categorySales}
                  layout="vertical"
                  margin={{ top: 15, right: 20, left: 10, bottom: 10 }}
                >
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis type="number" tickFormatter={formatAxisEuro} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={140}
                    interval={0}
                    tick={{ fontSize: 12 }}
                  />
                  <Tooltip content={<MoneyTooltip />} />
                  <Bar dataKey="sales" fill="#4caf50" radius={[0, 8, 8, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </article>

          <article className="panel span4">
            <h3>Device Distribution</h3>
            <div className="chartBox">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Tooltip content={<MoneyTooltip />} />
                  <Pie
                    data={deviceSales}
                    dataKey="sales"
                    nameKey="name"
                    innerRadius={58}
                    outerRadius={95}
                    paddingAngle={3}
                  >
                    {deviceSales.map((entry, index) => (
                      <Cell
                        key={`cell-${entry.name}-${index}`}
                        fill={pieColors[index % pieColors.length]}
                      />
                    ))}
                  </Pie>
                  <Legend verticalAlign="bottom" height={28} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </article>

          <article className="panel span4">
            <h3>Top 5 Countries</h3>
            <div className="chartBox">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={countrySales}
                  layout="vertical"
                  margin={{ top: 15, right: 20, left: 10, bottom: 10 }}
                >
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis type="number" tickFormatter={formatAxisEuro} />
                  <YAxis type="category" dataKey="name" width={90} />
                  <Tooltip content={<MoneyTooltip />} />
                  <Bar dataKey="sales" fill="#8bc34a" radius={[0, 8, 8, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </article>

          <article className="tablePanel span12">
            <h3>Top 10 Orders</h3>
            <div className="tableWrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Country</th>
                    <th>Category</th>
                    <th>Device</th>
                    <th>Date</th>
                    <th>Order Value (€)</th>
                  </tr>
                </thead>
                <tbody>
                  {tableRows.map((item, idx) => (
                    <tr
                      key={`${item.country}-${item.category}-${item.device}-${idx}`}
                    >
                      <td>{item.country}</td>
                      <td>{item.category}</td>
                      <td>{item.device}</td>
                      <td>{item.date}</td>
                      <td>€{formatEuro(item.price)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>

          <article className="insightPanel span12">
            <h3>Insight</h3>
            <ul>
              <li>Top country: {topCountry}.</li>
              <li>Top category: {topCategory}.</li>
              <li>Top device: {topDevice}.</li>
              <li>Peak sales month: {peakMonth}.</li>
            </ul>
          </article>
        </section>
      </div>
    </div>
  );
}

export default App;
