import { useEffect, useState } from "react";
import { useLocalSearchParams, router } from "expo-router";
import { View, Text, StyleSheet, Pressable, ScrollView, TextInput, Alert } from "react-native";
import { accessories, CustomerEnquiry, loadEnquiries, loadSession, saveEnquiry, vehicles } from "../data/store";
import { scheduleFollowUpNotification } from "../lib/followUpNotifications";
import { useTheme } from "../lib/Theme";

export default function EnquiryReview() {
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [item, setItem] = useState<CustomerEnquiry | null>(null);
  const [allowed, setAllowed] = useState(false);
  const [followUpAt, setFollowUpAt] = useState("");
  const [followUpNotes, setFollowUpNotes] = useState("");
  useEffect(() => { Promise.all([loadEnquiries(), loadSession()]).then(([items, user]) => { if (user?.role !== "super_admin" && !user?.canViewEnquiries) { router.replace("/"); return; } setAllowed(true); const found = items.find(entry => entry.id === id); if (found) { setItem(found); setFollowUpAt(found.followUpAt ? found.followUpAt.slice(0, 10) : ""); setFollowUpNotes(found.followUpNotes); } }); }, [id]);
  if (!allowed) return <View style={[s.page,{backgroundColor:colors.background}]} />;
  if (!item) return <View style={[s.page,{backgroundColor:colors.background}]}><Text style={[s.empty,{color:colors.ink}]}>Enquiry not found.</Text></View>;
  const vehicle = vehicles.find(v => v.id === item.vehicleId);
  const selected = accessories.filter(a => item.accessoryIds.includes(a.id));
  const update = async (status: CustomerEnquiry["status"]) => {
    if (status === "follow_up" && !followUpAt) { Alert.alert("Follow-up date required", "Enter the date for the next call."); return; }
    const scheduledAt = status === "follow_up" ? new Date(followUpAt).toISOString() : item.followUpAt;
    const next = { ...item, status, followUpAt: scheduledAt, followUpNotes };
    await saveEnquiry(next);
    if (status === "follow_up" && scheduledAt) await scheduleFollowUpNotification(item.customerName, scheduledAt, followUpNotes);
    setItem(next);
    Alert.alert("Enquiry updated", status === "follow_up" ? "The follow-up call was scheduled and notifications were enabled." : "The enquiry was updated.");
  };
  return <ScrollView style={[s.page,{backgroundColor:colors.background}]} contentContainerStyle={s.content}>
    <Pressable onPress={() => router.canGoBack() ? router.back() : router.replace("/enquiries")}><Text style={[s.back,{color:colors.primary}]}>‹ Back to enquiries</Text></Pressable>
    <Text style={[s.h1,{color:colors.ink}]}>Review Enquiry</Text><Text style={[s.sub,{color:colors.muted}]}>Open the customer record and schedule the next call.</Text>
    <View style={[s.card,{backgroundColor:colors.surface}]}><Text style={[s.name,{color:colors.ink}]}>{item.customerName}</Text><Text style={[s.meta,{color:colors.muted}]}>{item.phone}{item.email ? ` • ${item.email}` : ""}</Text><Text style={[s.meta,{color:colors.muted}]}>{vehicle?.model} {vehicle?.variant}</Text><Text style={[s.notes,{color:colors.ink}]}>{item.notes || "No additional notes."}</Text><Text style={[s.section,{color:colors.ink}]}>Selected accessories</Text>{selected.map(accessory => <Text style={[s.line,{color:colors.ink}]} key={accessory.id}>• {accessory.name} — ₹{(accessory.price + accessory.install).toLocaleString()}</Text>)}<Text style={[s.total,{color:colors.ink}]}>Total: ₹{Math.round(item.total).toLocaleString()}</Text></View>
    <Text style={[s.section,{color:colors.ink}]}>Follow-up call</Text>
    <TextInput style={[s.input,{backgroundColor:colors.surface,borderColor:colors.border,color:colors.ink}]} placeholder="Call date (YYYY-MM-DD)" placeholderTextColor={colors.muted} value={followUpAt} onChangeText={setFollowUpAt} />
    <TextInput style={[s.input, s.multiline,{backgroundColor:colors.surface,borderColor:colors.border,color:colors.ink}]} placeholder="Follow-up notes" placeholderTextColor={colors.muted} multiline value={followUpNotes} onChangeText={setFollowUpNotes} />
    <View style={s.statuses}>{(["new", "follow_up", "contacted", "closed"] as const).map(status => <Pressable key={status} style={[s.statusButton,{backgroundColor:colors.surface,borderColor:colors.border}, item.status === status && {backgroundColor:colors.softPrimary,borderColor:colors.primary}]} onPress={() => update(status)}><Text style={[s.statusText,{color:colors.ink}]}>{status === "follow_up" ? "Schedule follow-up" : status[0].toUpperCase() + status.slice(1)}</Text></Pressable>)}</View>
  </ScrollView>;
}
const s = StyleSheet.create({page:{flex:1,backgroundColor:"#f6f6f4"},content:{padding:22},back:{fontSize:17,color:"#b5121b",marginBottom:20},h1:{fontSize:30,fontWeight:"800",color:"#3b2024"},sub:{color:"#6f4b50",marginBottom:20},card:{backgroundColor:"#fff",padding:18,borderRadius:16},name:{fontSize:22,fontWeight:"800",color:"#3b2024"},meta:{color:"#6f4b50",marginTop:6},notes:{marginTop:16,lineHeight:21,color:"#3b2024"},section:{fontSize:18,fontWeight:"800",marginTop:20,marginBottom:10,color:"#3b2024"},line:{marginBottom:7,color:"#3b2024"},total:{fontSize:19,fontWeight:"800",marginTop:18,color:"#3b2024"},input:{backgroundColor:"#fff",borderWidth:1,borderColor:"#e2dfe0",borderRadius:12,padding:14,marginBottom:10,fontSize:16,color:"#3b2024"},multiline:{minHeight:90,textAlignVertical:"top"},statuses:{gap:10,marginTop:8},statusButton:{backgroundColor:"#fff",borderWidth:1,borderColor:"#e2dfe0",borderRadius:11,padding:14,alignItems:"center"},active:{backgroundColor:"#3b2024",borderColor:"#3b2024"},statusText:{fontWeight:"800",color:"#3b2024"},activeText:{color:"#fff"},empty:{padding:22,color:"#3b2024"}});
