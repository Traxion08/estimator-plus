import { router } from "expo-router";
import { View, Text, StyleSheet, Pressable, ScrollView } from "react-native";
import { StatusBar } from "expo-status-bar";
import { colors, shadow } from "../lib/ui";
import { loadSession, AppUser } from "../data/store";
import { useEffect, useState } from "react";
import { BrandLogo } from "../lib/BrandLogo";
import { useTheme } from "../lib/Theme";
import { ProfileDrawer } from "../lib/ProfileDrawer";

export default function Home() {
  const [user, setUser] = useState<AppUser | null>(null);
  const { mode, colors: themeColors } = useTheme();
  useEffect(() => { loadSession().then(setUser); }, []);
  return (
    <ScrollView style={[s.container,{backgroundColor:themeColors.background}]} contentContainerStyle={s.scrollContent} showsVerticalScrollIndicator>
      <StatusBar style={mode === "dark" ? "light" : "dark"} />
      <View style={s.header}>
        <ProfileDrawer user={user} />
        <View pointerEvents="box-none" style={s.brandCenter}><BrandLogo centered lightMode={mode === "light"} /></View>
      </View>
      <Text style={[s.sub,{color:themeColors.muted}]}>Professional accessory estimates and customer enquiries for your dealership.</Text>
      <Text style={[s.section,{color:themeColors.muted}]}>Quick actions</Text>

      {user && (user.role !== "user" || user.canViewEnquiries || user.canViewReports || user.canViewUsers || user.canManageAccessoryPrices || user.canManageStock) && <Pressable style={[s.card,{backgroundColor:themeColors.surface,borderColor:themeColors.border}]} onPress={() => router.push("/admin")}>
        <Text style={s.icon}>⚙</Text>
        <View style={s.cardText}><Text style={[s.title,{color:themeColors.ink}]}>{user.role === "super_admin" ? "Super Admin" : "Admin Workspace"}</Text><Text style={[s.desc,{color:themeColors.muted}]}>Manage the modules assigned to your account</Text></View><Text style={s.arrow}>›</Text>
      </Pressable>}

      <Pressable style={[s.card,{backgroundColor:themeColors.surface,borderColor:themeColors.border}]} onPress={() => router.push("/estimate")}>
        <Text style={[s.icon, s.blueIcon]}>₹</Text>
        <View style={s.cardText}><Text style={[s.title,{color:themeColors.ink}]}>Create Estimate</Text><Text style={[s.desc,{color:themeColors.muted}]}>Select a vehicle and calculate accessories</Text></View><Text style={s.arrow}>›</Text>
      </Pressable>
      {(user?.role === "super_admin" || user?.canViewEnquiries) && <Pressable style={[s.card,{backgroundColor:themeColors.surface,borderColor:themeColors.border}]} onPress={() => router.push("/enquiries")}>
        <Text style={[s.icon, s.greenIcon]}>□</Text>
        <View style={s.cardText}><Text style={[s.title,{color:themeColors.ink}]}>Customer Enquiries</Text><Text style={[s.desc,{color:themeColors.muted}]}>Save, review and print customer requests</Text></View><Text style={s.arrow}>›</Text>
      </Pressable>}
    </ScrollView>
  );
}
const s=StyleSheet.create({
 container:{flex:1,backgroundColor:colors.background,maxWidth:720,width:"100%",alignSelf:"center"},
 scrollContent:{padding:24,minHeight:"100%",justifyContent:"center"},
 header:{position:"relative",minHeight:78,justifyContent:"center",marginBottom:4,zIndex:10},brandCenter:{alignItems:"center",justifyContent:"center",paddingHorizontal:58},sub:{fontSize:16,lineHeight:23,color:colors.muted,marginTop:20,marginBottom:28,maxWidth:520,textAlign:"center",alignSelf:"center"},section:{fontSize:13,textTransform:"uppercase",letterSpacing:1,color:colors.muted,fontWeight:"800",marginBottom:12},card:{backgroundColor:colors.surface,padding:18,borderRadius:16,marginBottom:12,flexDirection:"row",alignItems:"center",gap:14,borderWidth:1,borderColor:colors.border,...shadow},icon:{width:42,height:42,borderRadius:12,backgroundColor:"#fff1f1",color:colors.primary,fontSize:22,fontWeight:"800",textAlign:"center",textAlignVertical:"center"},blueIcon:{backgroundColor:"#fff7ed"},greenIcon:{backgroundColor:"#f0fdf4",color:colors.success},cardText:{flex:1},title:{fontSize:17,fontWeight:"800",color:colors.ink},desc:{color:colors.muted,marginTop:4,lineHeight:20},arrow:{fontSize:28,color:"#98a2b3"}
});