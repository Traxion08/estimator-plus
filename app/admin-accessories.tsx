import { useEffect, useMemo, useState } from "react";
import { router } from "expo-router";
import { View, Text, StyleSheet, Pressable, ScrollView, TextInput, Alert } from "react-native";
import { Accessory, accessories, addAccessory, loadAccessories, loadSession, saveAccessory } from "../data/store";
import { colors, common } from "../lib/ui";
import { useTheme } from "../lib/Theme";

const numeric = (value: string) => value.replace(/[^0-9.]/g, "");

export default function Accessories() {
  const { colors: themeColors } = useTheme();
  const [items, setItems] = useState<Accessory[]>([]);
  const [allowed, setAllowed] = useState(false);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [price, setPrice] = useState("");
  const [install, setInstall] = useState("");
  const [gst, setGst] = useState("18");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editPrice, setEditPrice] = useState("");
  const [editInstall, setEditInstall] = useState("");
  const [editGst, setEditGst] = useState("");
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");

  const refresh = async () => setItems([...(await loadAccessories())]);
  useEffect(() => {
    Promise.all([loadSession(), loadAccessories()]).then(([user, loaded]) => {
      const canManage = user?.role === "super_admin" || user?.canManageAccessoryPrices === true;
      if (!canManage) {
        router.replace("/");
        return;
      }
      setAllowed(true);
      setItems([...loaded]);
    });
  }, []);

  const add = async () => {
    const selling = Number(price);
    const installation = Number(install) || 0;
    const tax = Number(gst);
    if (!name.trim() || !category.trim() || !Number.isFinite(selling) || selling < 0 || !Number.isFinite(tax) || tax < 0) {
      Alert.alert("Complete the form", "Enter an accessory name, category and valid prices.");
      return;
    }
    await addAccessory({ id: Date.now(), name: name.trim(), code: `NEW-${Date.now()}`, category: category.trim(), price: selling, install: installation, gst: tax, vehicleIds: [1, 2, 3] });
    setName(""); setCategory(""); setPrice(""); setInstall(""); setGst("18");
    await refresh();
  };

  const beginEdit = (item: Accessory) => {
    setEditingId(item.id);
    setEditPrice(String(item.price));
    setEditInstall(String(item.install));
    setEditGst(String(item.gst));
  };

  const saveEdit = async (item: Accessory) => {
    const next = { ...item, price: Number(editPrice), install: Number(editInstall), gst: Number(editGst) };
    if ([next.price, next.install, next.gst].some(value => !Number.isFinite(value) || value < 0)) {
      Alert.alert("Invalid prices", "Selling, installation and GST values must be zero or greater.");
      return;
    }
    await saveAccessory(next);
    setEditingId(null);
    await refresh();
  };
  const categories = useMemo(() => Array.from(new Set(items.map(item => item.category).filter(Boolean))).sort(), [items]);
  const visibleItems = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return items.filter(item => {
      const text = `${item.name} ${item.code} ${item.category}`.toLowerCase();
      return (!normalizedQuery || text.includes(normalizedQuery)) && (categoryFilter === "all" || item.category === categoryFilter);
    });
  }, [items, query, categoryFilter]);

  if (!allowed) return <View style={[common.page,{backgroundColor:themeColors.background}]} />;
  return <ScrollView style={[common.page,{backgroundColor:themeColors.background}]} contentContainerStyle={common.content}>
    <Pressable onPress={() => router.canGoBack() ? router.back() : router.replace("/")}><Text style={[common.back,{color:themeColors.primary}]}>‹  Back</Text></Pressable>
    <Text style={[common.title,{color:themeColors.ink}]}>Accessory Master</Text>
    <Text style={[common.subtitle,{color:themeColors.muted}]}>Manage accessory selling, installation and GST prices.</Text>
    <View style={[s.form,{backgroundColor:themeColors.surface,borderColor:themeColors.border}]}>
      <Text style={[s.label,{color:themeColors.ink}]}>Add accessory</Text>
      <TextInput style={[s.input,{backgroundColor:themeColors.background,borderColor:themeColors.border,color:themeColors.ink}]} placeholder="Accessory name" placeholderTextColor={themeColors.muted} value={name} onChangeText={setName} />
      <TextInput style={[s.input,{backgroundColor:themeColors.background,borderColor:themeColors.border,color:themeColors.ink}]} placeholder="Category" placeholderTextColor={themeColors.muted} value={category} onChangeText={setCategory} />
      <TextInput style={[s.input,{backgroundColor:themeColors.background,borderColor:themeColors.border,color:themeColors.ink}]} placeholder="Selling price" placeholderTextColor={themeColors.muted} value={price} onChangeText={value => setPrice(numeric(value))} keyboardType="numeric" />
      <TextInput style={[s.input,{backgroundColor:themeColors.background,borderColor:themeColors.border,color:themeColors.ink}]} placeholder="Installation charge" placeholderTextColor={themeColors.muted} value={install} onChangeText={value => setInstall(numeric(value))} keyboardType="numeric" />
      <TextInput style={[s.input,{backgroundColor:themeColors.background,borderColor:themeColors.border,color:themeColors.ink}]} placeholder="GST %" placeholderTextColor={themeColors.muted} value={gst} onChangeText={value => setGst(numeric(value))} keyboardType="numeric" />
      <Pressable style={s.button} onPress={add}><Text style={s.buttonText}>+ Add accessory</Text></Pressable>
    </View>
    <View style={s.toolbar}>
      <TextInput style={[s.search,{backgroundColor:themeColors.surface,borderColor:themeColors.border,color:themeColors.ink}]} placeholder="Search by name, code or category" placeholderTextColor={themeColors.muted} value={query} onChangeText={setQuery} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filters}>
        {["all", ...categories].map(category => <Pressable key={category} style={[s.filter,{borderColor:themeColors.border}, categoryFilter === category && {backgroundColor:themeColors.softPrimary,borderColor:themeColors.primary}]} onPress={() => setCategoryFilter(category)}>
          <Text style={{color:themeColors.primary,fontWeight:"800"}}>{category === "all" ? "All types" : category}</Text>
        </Pressable>)}
      </ScrollView>
    </View>
    {visibleItems.map(item => <View style={[s.card,{backgroundColor:themeColors.surface,borderColor:themeColors.border}]} key={item.id}>
      {editingId === item.id ? <View>
        <Text style={[s.name,{color:themeColors.ink}]}>{item.name}</Text>
        <TextInput style={[s.input,{backgroundColor:themeColors.background,borderColor:themeColors.border,color:themeColors.ink}]} placeholder="Selling price" placeholderTextColor={themeColors.muted} value={editPrice} onChangeText={value => setEditPrice(numeric(value))} keyboardType="numeric" />
        <TextInput style={[s.input,{backgroundColor:themeColors.background,borderColor:themeColors.border,color:themeColors.ink}]} placeholder="Installation charge" placeholderTextColor={themeColors.muted} value={editInstall} onChangeText={value => setEditInstall(numeric(value))} keyboardType="numeric" />
        <TextInput style={[s.input,{backgroundColor:themeColors.background,borderColor:themeColors.border,color:themeColors.ink}]} placeholder="GST %" placeholderTextColor={themeColors.muted} value={editGst} onChangeText={value => setEditGst(numeric(value))} keyboardType="numeric" />
        <View style={s.actions}><Pressable style={s.button} onPress={() => saveEdit(item)}><Text style={s.buttonText}>Save prices</Text></Pressable><Pressable style={s.cancel} onPress={() => setEditingId(null)}><Text style={s.cancelText}>Cancel</Text></Pressable></View>
      </View> : <View>
        <Text style={[s.name,{color:themeColors.ink}]}>{item.name}</Text>
        <Text style={[s.meta,{color:themeColors.muted}]}>{item.code} • {item.category}</Text>
        <Text style={[s.meta,{color:themeColors.muted}]}>Selling ₹{item.price.toLocaleString()}  •  Install ₹{item.install.toLocaleString()}  •  GST {item.gst}%</Text>
        <Pressable style={s.edit} onPress={() => beginEdit(item)}><Text style={s.editText}>Edit prices</Text></Pressable>
      </View>}
    </View>)}
  </ScrollView>;
}

const s = StyleSheet.create({
  form: { backgroundColor: colors.surface, padding: 18, borderRadius: 16, borderWidth: 1, borderColor: colors.border, marginBottom: 18 },
  label: { fontWeight: "800", color: colors.ink, marginBottom: 10 },
  input: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, padding: 13, borderRadius: 11, marginBottom: 10, fontSize: 15, color: colors.ink },
  button: { backgroundColor: colors.primary, padding: 14, borderRadius: 11, alignItems: "center" },
  buttonText: { color: "#fff", fontWeight: "800" },
  card: { backgroundColor: colors.surface, padding: 16, borderRadius: 14, borderWidth: 1, borderColor: colors.border, marginBottom: 10 },
  name: { fontSize: 17, fontWeight: "800", color: colors.ink },
  meta: { color: colors.muted, marginTop: 5 },
  edit: { marginTop: 12, paddingVertical: 9, paddingHorizontal: 11, borderRadius: 9, backgroundColor: colors.softBlue, alignSelf: "flex-start" },
  editText: { color: colors.primary, fontWeight: "800", fontSize: 13 },
  toolbar: { marginBottom: 12 },
  search: { borderWidth: 1, padding: 13, borderRadius: 11, fontSize: 15, marginBottom: 10 },
  filters: { gap: 8 },
  filter: { paddingVertical: 9, paddingHorizontal: 12, borderRadius: 9, borderWidth: 1 },
  actions: { flexDirection: "row", alignItems: "center", gap: 10 },
  cancel: { padding: 14, borderRadius: 11, borderWidth: 1, borderColor: colors.border },
  cancelText: { color: colors.ink, fontWeight: "800" }
});
