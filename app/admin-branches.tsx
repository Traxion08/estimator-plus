import { useEffect, useState } from "react";
import { router } from "expo-router";
import { View, Text, StyleSheet, Pressable, ScrollView, TextInput, Alert } from "react-native";
import { Branch, loadBranches, loadSession, saveBranch } from "../data/store";
import { colors, common } from "../lib/ui";
import { useTheme } from "../lib/Theme";

export default function AdminBranches() {
  const { colors: themeColors } = useTheme();
  const [branches, setBranches] = useState<Branch[]>([]);
  const [name, setName] = useState(""); const [city, setCity] = useState("");
  const refresh = () => loadBranches().then(setBranches);
  useEffect(() => { loadSession().then(user => { if (user?.role !== "super_admin") router.replace("/"); }); refresh(); }, []);
  const add = async () => {
    if (!name.trim() || !city.trim()) { Alert.alert("Complete the form", "Enter a branch name and city."); return; }
    await saveBranch({ id: Date.now().toString(), name: name.trim(), city: city.trim(), active: true });
    setName(""); setCity(""); refresh();
  };
  return <ScrollView style={[common.page,{backgroundColor:themeColors.background}]} contentContainerStyle={common.content}>
    <Pressable onPress={() => router.canGoBack() ? router.back() : router.replace("/")}><Text style={[common.back,{color:themeColors.primary}]}>‹  Back</Text></Pressable>
    <Text style={[common.title,{color:themeColors.ink}]}>Branches</Text><Text style={[common.subtitle,{color:themeColors.muted}]}>Create dealership or showroom locations for account assignment.</Text>
    <View style={[s.form,{backgroundColor:themeColors.surface,borderColor:themeColors.border}]}><Text style={[s.label,{color:themeColors.ink}]}>New branch</Text><TextInput style={[s.input,{backgroundColor:themeColors.background,borderColor:themeColors.border,color:themeColors.ink}]} placeholder="Branch name" placeholderTextColor={themeColors.muted} value={name} onChangeText={setName} /><TextInput style={[s.input,{backgroundColor:themeColors.background,borderColor:themeColors.border,color:themeColors.ink}]} placeholder="City" placeholderTextColor={themeColors.muted} value={city} onChangeText={setCity} /><Pressable style={[s.button,{backgroundColor:themeColors.primary}]} onPress={add}><Text style={s.buttonText}>Add branch</Text></Pressable></View>
    {branches.length === 0 ? <View style={[s.card,{backgroundColor:themeColors.surface,borderColor:themeColors.border}]}><Text style={[s.name,{color:themeColors.ink}]}>No branches yet</Text><Text style={[s.meta,{color:themeColors.muted}]}>Add your first branch above.</Text></View> : branches.map(branch => <View style={[s.card,{backgroundColor:themeColors.surface,borderColor:themeColors.border}]} key={branch.id}><Text style={[s.name,{color:themeColors.ink}]}>{branch.name}</Text><Text style={[s.meta,{color:themeColors.muted}]}>{branch.city}  •  Active</Text></View>)}
  </ScrollView>;
}
const s=StyleSheet.create({form:{backgroundColor:"#fff",padding:18,borderRadius:16,borderWidth:1,borderColor:colors.border,marginBottom:18},label:{fontWeight:"800",color:colors.ink,marginBottom:10},input:{borderWidth:1,borderColor:colors.border,borderRadius:11,padding:13,fontSize:15,marginBottom:10},button:{backgroundColor:colors.primary,padding:14,borderRadius:11,alignItems:"center"},buttonText:{color:"#fff",fontWeight:"800"},card:{backgroundColor:"#fff",padding:16,borderRadius:14,borderWidth:1,borderColor:colors.border,marginBottom:10},name:{fontWeight:"800",fontSize:17,color:colors.ink},meta:{color:colors.muted,marginTop:6}});
