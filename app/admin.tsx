import { router } from "expo-router";
import { View, Text, StyleSheet, Pressable, ScrollView } from "react-native";
import { vehicles, accessories, loadAccessories, loadSession, AppUser, loadEnquiries, loadStock } from "../data/store";
import { colors, common, shadow } from "../lib/ui";
import { useEffect, useState } from "react";
import { useTheme } from "../lib/Theme";

export default function Admin() {
 const [user, setUser] = useState<AppUser | null>(null);
 const [enquiryCount, setEnquiryCount] = useState(0);
 const [stockCount, setStockCount] = useState(0);
  const { colors: themeColors } = useTheme();
 useEffect(() => {
   loadSession().then(session => {
     setUser(session);
     const canOpen = session && (session.role !== "user" || session.canViewEnquiries || session.canViewReports || session.canViewUsers || session.canManageAccessoryPrices || session.canManageStock);
     if (!canOpen) router.replace("/");
   });
   loadAccessories();
   loadEnquiries().then(items => setEnquiryCount(items.length));
   loadStock().then(items => setStockCount(items.reduce((total, item) => total + item.quantity, 0)));
 }, []);
 return <ScrollView style={[common.page,{backgroundColor:themeColors.background}]} contentContainerStyle={common.content}>
  <Pressable onPress={()=>router.canGoBack() ? router.back() : router.replace("/")}><Text style={common.back}>‹  Back</Text></Pressable>
  <Text style={[common.title,{color:themeColors.ink}]}>{user?.role === "super_admin" ? "Admin Console" : "Admin Workspace"}</Text>
  <Text style={[common.subtitle,{color:themeColors.muted}]}>Master data and system control</Text>
  <Text style={[s.section,{color:themeColors.muted}]}>Workspace</Text>
  <View style={s.grid}>
   {user?.role !== "user" && <AdminCard icon="🚗" title="Vehicles" count={vehicles.length} onPress={()=>router.push("/admin-vehicles")} colors={themeColors} />}
   {(user?.role === "super_admin" || user?.canManageAccessoryPrices) && <AdminCard icon="🧩" title="Accessories" count={accessories.length} onPress={()=>router.push("/admin-accessories")} colors={themeColors} />}
   {(user?.role === "super_admin" || user?.canManageStock) && <AdminCard icon="📦" title="Stock" count={stockCount} onPress={()=>router.push("/admin-stock")} colors={themeColors} />}
   {(user?.role === "super_admin" || user?.canViewUsers) && <AdminCard icon="👥" title="Users" count={0} onPress={()=>router.push("/admin-users")} colors={themeColors} />}
   {user?.role === "super_admin" && <AdminCard icon="🏢" title="Branches" count={0} onPress={()=>router.push("/admin-branches")} colors={themeColors} />}
   {(user?.role === "super_admin" || user?.canViewEnquiries) && <AdminCard icon="🧾" title="Enquiries" count={enquiryCount} onPress={()=>router.push("/enquiries")} colors={themeColors} />}
   {(user?.role === "super_admin" || user?.canViewReports) && <AdminCard icon="📊" title="Reports" count={enquiryCount} onPress={()=>router.push("/admin-reports")} colors={themeColors} />}
  </View>
 </ScrollView>
}
function AdminCard(p:any){return <Pressable style={[s.card,{backgroundColor:p.colors.surface,borderColor:p.colors.border}]} onPress={p.onPress}><Text style={s.icon}>{p.icon}</Text><Text style={[s.title,{color:p.colors.ink}]}>{p.title}</Text><Text style={[s.count,{color:p.colors.primary}]}>{p.count}</Text></Pressable>}
const s=StyleSheet.create({section:{fontSize:13,textTransform:"uppercase",letterSpacing:1,color:colors.muted,fontWeight:"800",marginBottom:12},grid:{flexDirection:"row",flexWrap:"wrap",gap:12},card:{width:"47%",minWidth:145,backgroundColor:colors.surface,padding:16,borderRadius:16,borderWidth:1,borderColor:colors.border,...shadow},icon:{fontSize:26},title:{fontSize:16,fontWeight:"800",marginTop:12,color:colors.ink},count:{fontSize:24,fontWeight:"800",marginTop:5,color:colors.primary}});