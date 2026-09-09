import { useLocalSearchParams, router } from "expo-router";
import { useState } from "react";
import { View, Text, StyleSheet, Pressable, ScrollView, TextInput, Alert } from "react-native";
import { accessories, saveEnquiry, vehicles, CustomerEnquiry, loadSession } from "../data/store";
import { useTheme } from "../lib/Theme";

export default function Enquiry() {
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ vehicle?: string; accessories?: string }>();
  const initialVehicle = Number(params.vehicle) || 1;
  const initialAccessories = (params.accessories || "").split(",").filter(Boolean).map(Number);
  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [vehicleId, setVehicleId] = useState(initialVehicle);
  const [selected, setSelected] = useState<number[]>(initialAccessories);
  const available = accessories.filter(a => a.vehicleIds.includes(vehicleId));
  const chosen = available.filter(a => selected.includes(a.id));
  const subtotal = chosen.reduce((sum, a) => sum + a.price + a.install, 0);
  const gst = chosen.reduce((sum, a) => sum + (a.price + a.install) * a.gst / 100, 0);

  const submit = async () => {
    if (!customerName.trim() || !phone.trim()) {
      Alert.alert("Customer details required", "Enter the customer name and phone number.");
      return;
    }
    const session = await loadSession();
    const enquiry: CustomerEnquiry = {
      id: Date.now().toString(), customerName: customerName.trim(), phone: phone.trim(),
      email: email.trim(), notes: notes.trim(), vehicleId, accessoryIds: selected,
      subtotal, gst, total: subtotal + gst, createdAt: new Date().toISOString(),
      status: "new", followUpAt: null, followUpNotes: "",
      createdByUserId: session?.id || "unknown", createdByName: session?.name || "Unknown user"
    };
    await saveEnquiry(enquiry);
    router.replace(session?.role === "super_admin" || session?.canViewEnquiries ? "/enquiries" : "/");
  };

  return <ScrollView style={[s.page,{backgroundColor:colors.background}]} contentContainerStyle={s.content}>
    <Pressable onPress={() => router.canGoBack() ? router.back() : router.replace("/")}><Text style={[s.back,{color:colors.primary}]}>‹ Back</Text></Pressable>
    <Text style={[s.h1,{color:colors.ink}]}>Customer Enquiry</Text>
    <Text style={[s.sub,{color:colors.muted}]}>Save customer requirements for follow-up or printing.</Text>
    <TextInput style={[s.input,{backgroundColor:colors.surface,borderColor:colors.border,color:colors.ink}]} placeholder="Customer name *" placeholderTextColor={colors.muted} value={customerName} onChangeText={setCustomerName} />
    <TextInput style={[s.input,{backgroundColor:colors.surface,borderColor:colors.border,color:colors.ink}]} placeholder="Phone number *" placeholderTextColor={colors.muted} keyboardType="phone-pad" value={phone} onChangeText={setPhone} />
    <TextInput style={[s.input,{backgroundColor:colors.surface,borderColor:colors.border,color:colors.ink}]} placeholder="Email (optional)" placeholderTextColor={colors.muted} keyboardType="email-address" value={email} onChangeText={setEmail} />
    <Text style={[s.section,{color:colors.ink}]}>Vehicle</Text>
    {vehicles.map(v => <Pressable key={v.id} style={[s.option,{backgroundColor:colors.surface,borderColor:colors.border}, vehicleId === v.id && {backgroundColor:colors.softPrimary,borderColor:colors.primary}]} onPress={() => { setVehicleId(v.id); setSelected([]); }}>
      <Text style={[s.name,{color:colors.ink}]}>{v.model}</Text><Text style={[s.meta,{color:colors.muted}]}>{v.variant}</Text>
    </Pressable>)}
    <Text style={[s.section,{color:colors.ink}]}>Accessories</Text>
    {available.map(a => <Pressable key={a.id} style={[s.option,{backgroundColor:colors.surface,borderColor:colors.border}, selected.includes(a.id) && {backgroundColor:colors.softPrimary,borderColor:colors.primary}]} onPress={() => setSelected(ids => ids.includes(a.id) ? ids.filter(id => id !== a.id) : [...ids, a.id])}>
      <View><Text style={[s.name,{color:colors.ink}]}>{a.name}</Text><Text style={[s.meta,{color:colors.muted}]}>{a.code} • {a.category}</Text></View>
      <Text style={[s.price,{color:colors.ink}]}>₹{(a.price + a.install).toLocaleString()}</Text>
    </Pressable>)}
    <TextInput style={[s.input, s.notes,{backgroundColor:colors.surface,borderColor:colors.border,color:colors.ink}]} placeholder="Notes or special requirements" placeholderTextColor={colors.muted} multiline value={notes} onChangeText={setNotes} />
    <View style={[s.total,{backgroundColor:colors.surface}]}><Text style={{color:colors.ink}}>Subtotal: ₹{subtotal.toLocaleString()}</Text><Text style={{color:colors.ink}}>GST: ₹{Math.round(gst).toLocaleString()}</Text><Text style={[s.grand,{color:colors.ink}]}>Total: ₹{Math.round(subtotal + gst).toLocaleString()}</Text></View>
    <Pressable style={[s.button,{backgroundColor:colors.primary}]} onPress={submit}><Text style={s.buttonText}>Save Enquiry</Text></Pressable>
  </ScrollView>;
}

const s = StyleSheet.create({
  page:{flex:1,backgroundColor:"#f6f6f4"},content:{padding:22},back:{fontSize:17,color:"#b5121b",marginBottom:20},
  h1:{fontSize:30,fontWeight:"800",color:"#3b2024"},sub:{color:"#6f4b50",marginBottom:20},input:{backgroundColor:"#fff",borderWidth:1,borderColor:"#e2dfe0",borderRadius:12,padding:14,marginBottom:10,fontSize:16,color:"#3b2024"},
  notes:{minHeight:80,textAlignVertical:"top"},section:{fontSize:20,fontWeight:"800",marginTop:18,marginBottom:10,color:"#3b2024"},option:{backgroundColor:"#fff",padding:15,borderRadius:14,marginBottom:9,borderWidth:1,borderColor:"#e2dfe0",flexDirection:"row",justifyContent:"space-between"},active:{borderColor:"#b5121b",borderWidth:2},name:{fontSize:16,fontWeight:"700",color:"#3b2024"},meta:{color:"#6f4b50",marginTop:3},price:{fontWeight:"800",color:"#3b2024"},total:{backgroundColor:"#fff",padding:16,borderRadius:14,marginTop:10,gap:7},grand:{fontSize:19,fontWeight:"800",color:"#3b2024"},button:{backgroundColor:"#3b2024",padding:16,borderRadius:13,alignItems:"center",marginTop:16},buttonText:{color:"#fff",fontWeight:"800",fontSize:16}
});
