import { router } from "expo-router";
import { View, Text, StyleSheet, Pressable, ScrollView } from "react-native";
import { useEffect, useState } from "react";
import { AppUser, CustomerEnquiry, loadEnquiries, loadSession } from "../data/store";
import { useTheme } from "../lib/Theme";

export default function AdminReports() {
  const { colors } = useTheme();
  const [items, setItems] = useState<CustomerEnquiry[]>([]);
  const [user, setUser] = useState<AppUser | null>(null);
  useEffect(() => { Promise.all([loadEnquiries(), loadSession()]).then(([loaded, session]) => { if (session?.role !== "super_admin" && !session?.canViewReports) { router.replace("/"); return; } setItems(loaded); setUser(session); }); }, []);
  const byOwner = items.reduce<Record<string, number>>((result, item) => { result[item.createdByName] = (result[item.createdByName] || 0) + 1; return result; }, {});
  const max = Math.max(1, ...Object.values(byOwner));
  return <ScrollView style={[s.page,{backgroundColor:colors.background}]} contentContainerStyle={s.content}>
    <Pressable onPress={() => router.canGoBack() ? router.back() : router.replace("/")}><Text style={[s.back,{color:colors.primary}]}>‹ Back</Text></Pressable>
    <Text style={[s.h1,{color:colors.ink}]}>Reports</Text>
    <Text style={[s.sub,{color:colors.muted}]}>Review enquiry activity by admin and open saved customer records.</Text>
    <View style={[s.summary,{backgroundColor:colors.softPrimary}]}><Text style={[s.summaryValue,{color:colors.ink}]}>{items.length}</Text><Text style={[s.meta,{color:colors.muted}]}>Total enquiries</Text></View>
    <Text style={[s.section,{color:colors.ink}]}>Enquiries by team member</Text>
    {Object.entries(byOwner).map(([name, count]) => <View style={[s.row,{backgroundColor:colors.surface}]} key={name}><View style={s.rowLabel}><Text style={[s.title,{color:colors.ink}]}>{name}</Text><Text style={[s.count,{color:colors.primary}]}>{count}</Text></View><View style={[s.track,{backgroundColor:colors.border}]}><View style={[s.bar,{backgroundColor:colors.primary, width: `${(count / max) * 100}%` }]} /></View></View>)}
    {(user?.role === "super_admin" || user?.canViewEnquiries) && <Pressable style={[s.card,{backgroundColor:colors.surface}]} onPress={() => router.push("/enquiries")}><Text style={[s.title,{color:colors.ink}]}>Open enquiry records</Text><Text style={[s.meta,{color:colors.muted}]}>Review, follow up, export, print, or share saved enquiries.</Text></Pressable>}
  </ScrollView>;
}
const s = StyleSheet.create({page:{flex:1,backgroundColor:"#f6f6f4"},content:{padding:22},back:{fontSize:17,color:"#b5121b",marginBottom:20},h1:{fontSize:30,fontWeight:"800",color:"#3b2024"},sub:{color:"#6f4b50",marginBottom:22},summary:{backgroundColor:"#3b2024",padding:20,borderRadius:16,marginBottom:22},summaryValue:{fontSize:34,fontWeight:"900",color:"#fff"},section:{fontSize:18,fontWeight:"800",marginBottom:12,color:"#3b2024"},row:{backgroundColor:"#fff",padding:15,borderRadius:14,marginBottom:10},rowLabel:{flexDirection:"row",justifyContent:"space-between"},title:{fontSize:17,fontWeight:"700",color:"#3b2024"},count:{fontSize:18,fontWeight:"900",color:"#b5121b"},meta:{color:"#6f4b50",marginTop:7},track:{height:10,backgroundColor:"#e2dfe0",borderRadius:6,marginTop:12,overflow:"hidden"},bar:{height:"100%",backgroundColor:"#b5121b",borderRadius:6},card:{backgroundColor:"#fff",padding:18,borderRadius:16,marginTop:14}});
