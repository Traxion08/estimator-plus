import { useEffect, useMemo, useState } from "react";
import { router } from "expo-router";
import { Alert, Platform, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from "react-native";
import { Accessory, StockRecord, loadAccessories, loadSession, loadStock, saveStock, deleteStock } from "../data/store";
import { colors, common } from "../lib/ui";
import { useTheme } from "../lib/Theme";

const csvEscape = (value: string | number) => `"${String(value).replace(/"/g, "\"\"")}"`;
const numeric = (value: string) => value.replace(/[^0-9.-]/g, "");

function parseCsvLine(line: string): string[] {
  const values: string[] = [];
  let value = "";
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const character = line[index];
    if (character === "\"") {
      if (quoted && line[index + 1] === "\"") { value += "\""; index += 1; }
      else quoted = !quoted;
    } else if (character === "," && !quoted) {
      values.push(value.trim()); value = "";
    } else value += character;
  }
  values.push(value.trim());
  return values;
}

export default function AdminStock() {
  const { colors: themeColors } = useTheme();
  const [allowed, setAllowed] = useState(false);
  const [records, setRecords] = useState<StockRecord[]>([]);
  const [accessoryList, setAccessoryList] = useState<Accessory[]>([]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "low">("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [accessoryCode, setAccessoryCode] = useState("");
  const [quantity, setQuantity] = useState("");
  const [supplier, setSupplier] = useState("");
  const [receivedAt, setReceivedAt] = useState(new Date().toISOString().slice(0, 10));
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [csv, setCsv] = useState("");

  const refresh = async () => setRecords(await loadStock());
  useEffect(() => {
    Promise.all([loadSession(), loadAccessories(), loadStock()]).then(([user, loadedAccessories, loadedRecords]) => {
      const canManage = user?.role === "super_admin" || user?.canManageStock === true;
      if (!canManage) { router.replace("/"); return; }
      setAllowed(true);
      setAccessoryList(loadedAccessories);
      setRecords(loadedRecords);
    });
  }, []);

  const stockTotals = useMemo(() => records.reduce<Record<number, number>>((totals, record) => {
    totals[record.accessoryId] = (totals[record.accessoryId] || 0) + record.quantity;
    return totals;
  }, {}), [records]);

  const visibleRecords = records.filter(record => {
    const accessory = accessoryList.find(item => item.id === record.accessoryId);
    const text = `${accessory?.name || ""} ${accessory?.code || record.accessoryId} ${record.supplier} ${record.reference}`.toLowerCase();
    const matchesQuery = !query.trim() || text.includes(query.trim().toLowerCase());
    const matchesFilter = filter === "all" || (stockTotals[record.accessoryId] || 0) <= 0;
    const matchesCategory = categoryFilter === "all" || accessory?.category === categoryFilter;
    return matchesQuery && matchesFilter && matchesCategory;
  });
  const categories = Array.from(new Set(accessoryList.map(item => item.category).filter(Boolean))).sort();

  const resetForm = () => {
    setEditingId(null); setAccessoryCode(""); setQuantity(""); setSupplier("");
    setReceivedAt(new Date().toISOString().slice(0, 10)); setReference(""); setNotes("");
  };

  const save = async () => {
    const accessory = accessoryList.find(item => item.code.toLowerCase() === accessoryCode.trim().toLowerCase() || String(item.id) === accessoryCode.trim());
    const amount = Number(quantity);
    if (!accessory || !Number.isFinite(amount) || amount <= 0 || !receivedAt.trim()) {
      Alert.alert("Complete the form", "Use an accessory code or ID and a quantity greater than zero.");
      return;
    }
    await saveStock({ id: editingId || Date.now().toString(), accessoryId: accessory.id, quantity: amount, supplier: supplier.trim(), receivedAt: receivedAt.trim(), reference: reference.trim(), notes: notes.trim() });
    resetForm();
    await refresh();
  };

  const beginEdit = (record: StockRecord) => {
    const accessory = accessoryList.find(item => item.id === record.accessoryId);
    setEditingId(record.id); setAccessoryCode(accessory?.code || String(record.accessoryId)); setQuantity(String(record.quantity));
    setSupplier(record.supplier); setReceivedAt(record.receivedAt); setReference(record.reference); setNotes(record.notes);
  };

  const remove = (record: StockRecord) => Alert.alert("Delete stock record?", "This will remove the received quantity from stock totals.", [
    { text: "Cancel", style: "cancel" },
    { text: "Delete", style: "destructive", onPress: async () => { await deleteStock(record.id); await refresh(); } }
  ]);

  const importCsv = async () => {
    const lines = csv.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    if (!lines.length) { Alert.alert("Paste CSV data", "Add one or more stock rows before importing."); return; }
    const start = lines[0].toLowerCase().startsWith("accessorycode") ? 1 : 0;
    const imported: StockRecord[] = [];
    for (const line of lines.slice(start)) {
      const [code, amountText, supplierValue = "", date = new Date().toISOString().slice(0, 10), referenceValue = "", notesValue = ""] = parseCsvLine(line);
      const accessory = accessoryList.find(item => item.code.toLowerCase() === code.toLowerCase() || String(item.id) === code);
      const amount = Number(amountText);
      if (accessory && Number.isFinite(amount) && amount > 0) {
        imported.push({ id: `${Date.now()}-${imported.length}`, accessoryId: accessory.id, quantity: amount, supplier: supplierValue, receivedAt: date, reference: referenceValue, notes: notesValue });
      }
    }
    if (!imported.length) { Alert.alert("Nothing imported", "Check that accessoryCode values match the accessory master."); return; }
    for (const record of imported) await saveStock(record);
    setCsv(""); await refresh();
    Alert.alert("Import complete", `${imported.length} stock record${imported.length === 1 ? "" : "s"} imported.`);
  };

  const downloadCsv = async (rows: StockRecord[], filename: string) => {
    const header = "accessoryCode,quantity,supplier,receivedAt,reference,notes";
    const body = rows.map(record => {
      const accessory = accessoryList.find(item => item.id === record.accessoryId);
      return [accessory?.code || record.accessoryId, record.quantity, record.supplier, record.receivedAt, record.reference, record.notes].map(csvEscape).join(",");
    });
    const content = [header, ...body].join("\n");
    if (Platform.OS === "web" && typeof document !== "undefined") {
      const url = URL.createObjectURL(new Blob([content], { type: "text/csv;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url; link.download = filename; link.click(); URL.revokeObjectURL(url);
    } else await Share.share({ title: filename, message: content });
  };

  if (!allowed) return <View style={common.page} />;
  return <ScrollView style={[common.page, { backgroundColor: themeColors.background }]} contentContainerStyle={common.content}>
    <Pressable onPress={() => router.canGoBack() ? router.back() : router.replace("/")}><Text style={[common.back, { color: themeColors.primary }]}>‹  Back</Text></Pressable>
    <Text style={[common.title, { color: themeColors.ink }]}>Stock management</Text>
    <Text style={[common.subtitle, { color: themeColors.muted }]}>Receive stock, track available quantities and import stock records.</Text>
    <View style={[s.form, { backgroundColor: themeColors.surface, borderColor: themeColors.border }]}>
      <Text style={[s.label, { color: themeColors.ink }]}>{editingId ? "Edit stock record" : "Receive stock"}</Text>
      <TextInput style={[s.input, { color: themeColors.ink, borderColor: themeColors.border }]} placeholder="Accessory code (for example MAT-XUV3XO)" placeholderTextColor={themeColors.muted} value={accessoryCode} onChangeText={setAccessoryCode} />
      <TextInput style={[s.input, { color: themeColors.ink, borderColor: themeColors.border }]} placeholder="Quantity received" placeholderTextColor={themeColors.muted} value={quantity} onChangeText={value => setQuantity(numeric(value))} keyboardType="numeric" />
      <TextInput style={[s.input, { color: themeColors.ink, borderColor: themeColors.border }]} placeholder="Supplier (optional)" placeholderTextColor={themeColors.muted} value={supplier} onChangeText={setSupplier} />
      <TextInput style={[s.input, { color: themeColors.ink, borderColor: themeColors.border }]} placeholder="Received date (YYYY-MM-DD)" placeholderTextColor={themeColors.muted} value={receivedAt} onChangeText={setReceivedAt} />
      <TextInput style={[s.input, { color: themeColors.ink, borderColor: themeColors.border }]} placeholder="Reference / invoice number" placeholderTextColor={themeColors.muted} value={reference} onChangeText={setReference} />
      <TextInput style={[s.input, { color: themeColors.ink, borderColor: themeColors.border }]} placeholder="Notes (optional)" placeholderTextColor={themeColors.muted} value={notes} onChangeText={setNotes} />
      <View style={s.actions}><Pressable style={s.button} onPress={save}><Text style={s.buttonText}>{editingId ? "Save record" : "Receive stock"}</Text></Pressable>{editingId && <Pressable style={s.cancel} onPress={resetForm}><Text style={[s.cancelText, { color: themeColors.ink }]}>Cancel</Text></Pressable>}</View>
    </View>
    <View style={s.toolbar}><TextInput style={[s.search, { backgroundColor: themeColors.surface, color: themeColors.ink, borderColor: themeColors.border }]} placeholder="Search name, code, supplier or reference" placeholderTextColor={themeColors.muted} value={query} onChangeText={setQuery} /><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filters}><Pressable style={[s.filter, { borderColor: themeColors.border }, filter === "all" && { backgroundColor: themeColors.softPrimary, borderColor: themeColors.primary }]} onPress={() => setFilter("all")}><Text style={{ color: themeColors.primary, fontWeight: "800" }}>All stock</Text></Pressable><Pressable style={[s.filter, { borderColor: themeColors.border }, filter === "low" && { backgroundColor: themeColors.softPrimary, borderColor: themeColors.primary }]} onPress={() => setFilter("low")}><Text style={{ color: themeColors.primary, fontWeight: "800" }}>Out of stock</Text></Pressable>{categories.map(category => <Pressable key={category} style={[s.filter, { borderColor: themeColors.border }, categoryFilter === category && { backgroundColor: themeColors.softPrimary, borderColor: themeColors.primary }]} onPress={() => setCategoryFilter(categoryFilter === category ? "all" : category)}><Text style={{ color: themeColors.primary, fontWeight: "800" }}>{category}</Text></Pressable>)}</ScrollView></View>
    <View style={s.actions}><Pressable style={s.secondary} onPress={() => downloadCsv(records, "stock-export.csv")}><Text style={s.secondaryText}>Export CSV</Text></Pressable><Pressable style={s.secondary} onPress={() => downloadCsv([], "stock-template.csv")}><Text style={s.secondaryText}>Download template</Text></Pressable></View>
    {visibleRecords.map(record => {
      const accessory = accessoryList.find(item => item.id === record.accessoryId);
      const total = stockTotals[record.accessoryId] || 0;
      return <View style={[s.card, { backgroundColor: themeColors.surface, borderColor: themeColors.border }]} key={record.id}>
        <View style={s.cardTop}><Text style={[s.name, { color: themeColors.ink }]}>{accessory?.name || `Accessory ${record.accessoryId}`}</Text><Text style={[s.quantity, { color: total <= 0 ? themeColors.primary : themeColors.success }]}>{total} in stock</Text></View>
        <Text style={[s.meta, { color: themeColors.muted }]}>{accessory?.code || record.accessoryId} • Received {record.quantity} on {record.receivedAt}</Text>
        <Text style={[s.meta, { color: themeColors.muted }]}>{record.supplier || "No supplier"}{record.reference ? ` • ${record.reference}` : ""}</Text>
        <View style={s.actions}><Pressable style={s.edit} onPress={() => beginEdit(record)}><Text style={s.editText}>Edit</Text></Pressable><Pressable style={s.delete} onPress={() => remove(record)}><Text style={s.deleteText}>Delete</Text></Pressable></View>
      </View>;
    })}
    <View style={[s.importBox, { backgroundColor: themeColors.surface, borderColor: themeColors.border }]}>
      <Text style={[s.label, { color: themeColors.ink }]}>CSV / Excel-compatible import</Text>
      <Text style={[s.meta, { color: themeColors.muted }]}>Paste CSV rows: accessoryCode,quantity,supplier,receivedAt,reference,notes</Text>
      <TextInput style={[s.csv, { color: themeColors.ink, borderColor: themeColors.border }]} multiline value={csv} onChangeText={setCsv} placeholder={"MAT-XUV3XO,10,Acme,2026-09-09,INV-1,Opening stock"} placeholderTextColor={themeColors.muted} />
      <Pressable style={s.button} onPress={importCsv}><Text style={s.buttonText}>Import CSV</Text></Pressable>
    </View>
  </ScrollView>;
}

const s = StyleSheet.create({
  form: { padding: 18, borderRadius: 16, borderWidth: 1, marginBottom: 18 },
  label: { fontWeight: "800", marginBottom: 10 },
  input: { backgroundColor: "transparent", borderWidth: 1, padding: 13, borderRadius: 11, marginBottom: 10, fontSize: 15 },
  actions: { flexDirection: "row", alignItems: "center", gap: 10, flexWrap: "wrap" },
  button: { backgroundColor: colors.primary, padding: 14, borderRadius: 11, alignItems: "center" },
  buttonText: { color: "#fff", fontWeight: "800" },
  cancel: { padding: 14, borderRadius: 11, borderWidth: 1, borderColor: colors.border },
  cancelText: { fontWeight: "800" },
  toolbar: { marginBottom: 12 },
  search: { backgroundColor: colors.surface, borderWidth: 1, padding: 13, borderRadius: 11, fontSize: 15, marginBottom: 10 },
  filters: { flexDirection: "row", gap: 8 },
  filter: { paddingVertical: 9, paddingHorizontal: 12, borderRadius: 9, borderWidth: 1, borderColor: colors.border },
  secondary: { paddingVertical: 10, paddingHorizontal: 12, borderRadius: 9, borderWidth: 1, borderColor: colors.border, marginBottom: 12 },
  secondaryText: { color: colors.primary, fontWeight: "800" },
  card: { padding: 16, borderRadius: 14, borderWidth: 1, marginBottom: 10 },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  name: { fontSize: 17, fontWeight: "800", flex: 1 },
  quantity: { fontWeight: "800" },
  meta: { marginTop: 5 },
  edit: { marginTop: 10, paddingVertical: 8, paddingHorizontal: 11, borderRadius: 8, backgroundColor: colors.softBlue },
  editText: { color: colors.primary, fontWeight: "800" },
  delete: { marginTop: 10, paddingVertical: 8, paddingHorizontal: 11, borderRadius: 8, borderWidth: 1, borderColor: colors.border },
  deleteText: { color: colors.primary, fontWeight: "800" },
  importBox: { padding: 18, borderRadius: 16, borderWidth: 1, marginTop: 8 },
  csv: { minHeight: 110, textAlignVertical: "top", borderWidth: 1, borderRadius: 11, padding: 13, marginBottom: 10 }
});
