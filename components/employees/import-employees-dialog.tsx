"use client";

import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Download, FileText, Loader2, Upload, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { toast } from "@/hooks/use-toast";
import {
  downloadTemplate,
  parseCSVPreview,
  type ImportResult,
  type ImportSummary,
} from "@/components/employees/employee-utils";

/** CSV bulk import of employees (admin). Same flow and API as before. */
export function ImportEmployeesDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const [csvPreview, setCsvPreview] = useState<Record<string, string>[]>([]);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [importResults, setImportResults] = useState<ImportResult[] | null>(null);
  const [importSummary, setImportSummary] = useState<ImportSummary | null>(null);
  const [importing, setImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // CSV import handlers
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvFile(file);
    setImportResults(null);
    setImportSummary(null);
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      setCsvPreview(parseCSVPreview(text));
    };
    reader.readAsText(file);
  };

  const handleImport = async () => {
    if (!csvFile) return;
    setImporting(true);
    setImportResults(null);
    setImportSummary(null);
    const formData = new FormData();
    formData.append("file", csvFile);
    try {
      const res = await fetch("/api/employees/import", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Import failed", description: data.error, variant: "destructive" });
        return;
      }
      setImportResults(data.results);
      setImportSummary(data.summary);
      queryClient.invalidateQueries({ queryKey: ["employees"] });
      toast({
        title: `Import done: ${data.summary.succeeded}/${data.summary.total} succeeded`,
        description: data.summary.smsSent > 0
          ? `SMS imetumwa kwa wafanyakazi ${data.summary.smsSent}`
          : "SMS hazikutumwa — angalia muunganiko wa Swala SMS",
      });
    } catch {
      toast({ title: "Network error", variant: "destructive" });
    } finally {
      setImporting(false);
    }
  };

  const resetImport = () => {
    setCsvFile(null);
    setCsvPreview([]);
    setImportResults(null);
    setImportSummary(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const close = () => {
    resetImport();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) close(); else onOpenChange(true); }}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Upload className="h-5 w-5" />
            Ingiza Wafanyakazi kwa CSV
          </DialogTitle>
          <DialogDescription>
            Pakia faili ya CSV. Kila mfanyakazi atapewa PIN ya siri kupitia SMS.
          </DialogDescription>
        </DialogHeader>

        {importResults ? (
          <div className="space-y-4">
            {importSummary && (
              <div className="grid grid-cols-3 gap-3">
                <Card><CardContent className="p-3 text-center">
                  <p className="text-2xl font-bold text-success-foreground">{importSummary.succeeded}</p>
                  <p className="text-xs text-muted-foreground">Wamefanikiwa</p>
                </CardContent></Card>
                <Card><CardContent className="p-3 text-center">
                  <p className="text-2xl font-bold text-danger-foreground">{importSummary.failed}</p>
                  <p className="text-xs text-muted-foreground">Wameshindwa</p>
                </CardContent></Card>
                <Card><CardContent className="p-3 text-center">
                  <p className="text-2xl font-bold text-info-foreground">{importSummary.smsSent}</p>
                  <p className="text-xs text-muted-foreground">SMS Zimetumwa</p>
                </CardContent></Card>
              </div>
            )}
            <div className="max-h-64 overflow-y-auto rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12">Row</TableHead>
                    <TableHead>Jina</TableHead>
                    <TableHead>Simu</TableHead>
                    <TableHead>Hali</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {importResults.map((r) => (
                    <TableRow key={r.row}>
                      <TableCell className="text-muted-foreground text-xs">{r.row}</TableCell>
                      <TableCell className="font-medium">{r.name}</TableCell>
                      <TableCell className="text-muted-foreground text-xs">{r.phone}</TableCell>
                      <TableCell>
                        {r.status === "success" ? (
                          <div className="flex items-center gap-1 text-success-foreground">
                            <CheckCircle2 className="h-4 w-4" />
                            <span className="text-xs">{r.smsSent ? "OK + SMS" : "OK (SMS pending)"}</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1 text-danger-foreground">
                            <XCircle className="h-4 w-4" />
                            <span className="text-xs">{r.error}</span>
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={resetImport}>Ingiza Zaidi</Button>
              <Button onClick={() => close()}>Maliza</Button>
            </DialogFooter>
          </div>
        ) : (
          <div className="space-y-4">
            <Card className="border-dashed">
              <CardContent className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <FileText className="h-8 w-8 text-muted-foreground" />
                  <div>
                    <p className="text-sm font-medium">Pakua kiolezo cha CSV</p>
                    <p className="text-xs text-muted-foreground">
                      Safu: name, phone, type, department, daily_rate, monthly_salary, food_advance_amount, overtime_rule
                    </p>
                  </div>
                </div>
                <Button variant="outline" size="sm" onClick={downloadTemplate}>
                  <Download className="h-4 w-4 mr-2" />Kiolezo
                </Button>
              </CardContent>
            </Card>
            <div className="space-y-2">
              <Label>Chagua Faili ya CSV</Label>
              <Input
                ref={fileInputRef}
                type="file"
                accept=".csv,text/csv"
                onChange={handleFileChange}
                className="cursor-pointer"
              />
            </div>
            {csvPreview.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium">Hakiki ({csvPreview.length} safu)</p>
                  <Badge variant="secondary">{csvPreview.length} wafanyakazi</Badge>
                </div>
                <div className="max-h-56 overflow-y-auto rounded-lg border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Jina</TableHead>
                        <TableHead>Simu</TableHead>
                        <TableHead>Aina</TableHead>
                        <TableHead>Kiwango</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {csvPreview.map((row, i) => (
                        <TableRow key={i}>
                          <TableCell className="font-medium">{row.name || "—"}</TableCell>
                          <TableCell className="text-xs text-muted-foreground">{row.phone}</TableCell>
                          <TableCell>
                            {row.type ? (
                              <Badge variant={row.type === "casual" ? "info" : "success"} className="text-xs capitalize">
                                {row.type}
                              </Badge>
                            ) : "—"}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {row.type === "casual"
                              ? (row.daily_rate ? `${row.daily_rate}/siku` : "—")
                              : (row.monthly_salary ? `${row.monthly_salary}/mwezi` : "—")}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => close()}>Ghairi</Button>
              <Button onClick={handleImport} disabled={!csvFile || csvPreview.length === 0 || importing}>
                {importing ? (
                  <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Inaingiza...</>
                ) : (
                  <><Upload className="h-4 w-4 mr-2" />Ingiza {csvPreview.length > 0 ? `(${csvPreview.length})` : ""}</>
                )}
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
