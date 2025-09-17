import { useEffect, useMemo, useState } from "react";
import { useClusteringStore } from "@/lib/clustering-store";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Progress } from "@/components/ui/progress";
import { Upload, Download, Play, CheckCircle2, AlertTriangle } from "lucide-react";

function downloadText(filename: string, text: string) {
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

export default function ClusterScoringPage() {
  const { isRunning, progress, logs, assignments, scores, runKnn, runScore } = useClusteringStore();
  const [csvText, setCsvText] = useState<string>("");
  const [rows, setRows] = useState<Array<Record<string, string | number>>>([]);
  const [parseError, setParseError] = useState<string | null>(null);

  useEffect(() => { document.title = "Phân cụm & Xếp thang điểm"; }, []);

  const parseCsv = (text: string) => {
    try {
      const lines = text.split(/\r?\n/).filter(Boolean);
      if (lines.length === 0) { setRows([]); return; }
      const headers = lines[0].split(',').map(h => h.trim());
      const out: Array<Record<string, string | number>> = [];
      for (let i = 1; i < lines.length; i++) {
        const cols = lines[i].split(',');
        const row: Record<string, string | number> = {};
        headers.forEach((h, idx) => {
          const raw = (cols[idx] ?? "").trim();
          const num = raw === "" ? NaN : Number(raw);
          row[h] = Number.isFinite(num) && h !== 'taxcode' && h !== 'sector_unique_id' ? num : raw;
        });
        out.push(row);
      }
      setRows(out); setParseError(null);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setParseError(msg);
    }
  };

  const handleFile = async (file: File) => {
    const text = await file.text();
    setCsvText(text);
    parseCsv(text);
  };

  const headers = useMemo(() => {
    const seth = new Set<string>();
    rows.forEach(r => Object.keys(r).forEach(k => seth.add(k)));
    return Array.from(seth);
  }, [rows]);

  const canScore = assignments.length > 0;

  return (
    <div className="h-screen flex bg-background">
      {/* Sidebar */}
      <div className="w-full lg:w-96 border-r border-border p-4 space-y-4">
        <h1 className="text-xl font-semibold">Phân cụm & Xếp thang điểm</h1>
        <p className="text-sm text-muted-foreground">Theo đặc tả UI v2 (tier 1–8)</p>

        <Separator />

        <div className="space-y-2">
          <label className="text-sm font-medium">Import CSV</label>
          <Input type="file" accept=".csv" onChange={(e) => e.target.files && handleFile(e.target.files[0])} />
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => {
              import("@/lib/knn-scoring-api").then(m => downloadText("sample.csv", m.knnScoringApi.sampleCsv()));
            }}>
              <Download className="h-4 w-4 mr-1"/> CSV mẫu
            </Button>
            <Button size="sm" variant="outline" onClick={() => { setCsvText(""); setRows([]); }}>
              Xoá
            </Button>
          </div>
          <textarea className="w-full h-40 text-sm bg-card border border-border rounded p-2 font-mono"
                    placeholder="Dán CSV vào đây..."
                    value={csvText}
                    onChange={(e) => { setCsvText(e.target.value); parseCsv(e.target.value); }} />
          {parseError && (
            <div className="text-xs text-red-600 flex items-center gap-1"><AlertTriangle className="h-3 w-3"/> {parseError}</div>
          )}
        </div>

        <Separator />

        <div className="space-y-2">
          <div className="font-medium">Stepper</div>
          <ol className="text-sm space-y-1">
            <li><span className="font-medium">1) Dữ liệu</span> — {rows.length} dòng</li>
            <li><span className="font-medium">2) Gán cụm</span> — {assignments.length} kết quả</li>
            <li><span className="font-medium">3) Xếp thang điểm</span> — {Object.keys(scores).length} DN</li>
          </ol>
        </div>

        <div className="space-y-2">
          <Button className="w-full" onClick={() => runKnn(rows)} disabled={isRunning || rows.length === 0}>
            <Play className="h-4 w-4 mr-1"/> Chạy /knn
          </Button>
          <Button className="w-full" onClick={() => runScore()} disabled={isRunning || !canScore}>
            <CheckCircle2 className="h-4 w-4 mr-1"/> Chạy /score
          </Button>
        </div>

        {isRunning && (
          <Card className="p-3">
            <div className="flex items-center justify-between mb-1 text-sm">
              <span>Đang xử lý...</span><span>{Math.round(progress)}%</span>
            </div>
            <Progress value={progress} />
          </Card>
        )}
      </div>

      {/* Main */}
      <div className="flex-1 p-4 overflow-auto space-y-4">
        <div className="text-sm text-muted-foreground">Bước 1 — Preview 20 dòng</div>
        <div className="overflow-auto border border-border rounded">
          <table className="min-w-full text-sm">
            <thead className="bg-card sticky top-0">
              <tr>
                {headers.map(h => (<th key={h} className="text-left px-2 py-1 border-b border-border">{h}</th>))}
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 20).map((r, i) => (
                <tr key={i} className="odd:bg-muted/50">
                  {headers.map(h => (<td key={h} className="px-2 py-1 border-b border-border">{String((r as any)[h] ?? "")}</td>))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <Separator />

        <div className="text-sm text-muted-foreground">Bước 2 — Assignments</div>
        <div className="overflow-auto border border-border rounded">
          <table className="min-w-full text-sm">
            <thead className="bg-card sticky top-0">
              <tr>
                {["taxcode","cluster","confidence","distance_to_centroid"].map(h => (<th key={h} className="text-left px-2 py-1 border-b border-border">{h}</th>))}
              </tr>
            </thead>
            <tbody>
              {assignments.slice(0, 100).map((a, i) => (
                <tr key={i} className="odd:bg-muted/50">
                  <td className="px-2 py-1 border-b border-border">{a.taxcode}</td>
                  <td className="px-2 py-1 border-b border-border">{a.cluster}</td>
                  <td className="px-2 py-1 border-b border-border">{a.confidence.toFixed(2)}</td>
                  <td className="px-2 py-1 border-b border-border">{a.distance_to_centroid.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <Separator />

        <div className="text-sm text-muted-foreground">Bước 3 — Scores (tier 1–8)</div>
        <div className="overflow-auto border border-border rounded">
          <table className="min-w-full text-sm">
            <thead className="bg-card sticky top-0">
              <tr>
                <th className="text-left px-2 py-1 border-b border-border">taxcode</th>
                <th className="text-left px-2 py-1 border-b border-border">metric</th>
                <th className="text-left px-2 py-1 border-b border-border">tier</th>
                <th className="text-left px-2 py-1 border-b border-border">raw</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(scores).slice(0, 20).flatMap(([tax, per]) =>
                Object.entries(per).slice(0, 10).map(([m, v], idx) => (
                  <tr key={`${tax}-${m}-${idx}`} className="odd:bg-muted/50">
                    <td className="px-2 py-1 border-b border-border">{tax}</td>
                    <td className="px-2 py-1 border-b border-border">{m}</td>
                    <td className="px-2 py-1 border-b border-border">{v.tier}</td>
                    <td className="px-2 py-1 border-b border-border">{v.raw_value.toFixed(2)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => {
            downloadText("assignments.json", JSON.stringify(assignments, null, 2));
          }}>Export assignments JSON</Button>
          <Button size="sm" variant="outline" onClick={() => {
            downloadText("scores.json", JSON.stringify(scores, null, 2));
          }}>Export scores JSON</Button>
        </div>

        <div className="space-y-1">
          <div className="text-sm font-medium">Logs</div>
          <Card className="p-2">
            <div className="text-xs font-mono space-y-0.5 max-h-48 overflow-auto">
              {logs.map((l, i) => (<div key={i}>[{l.type}] {l.message}</div>))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}


