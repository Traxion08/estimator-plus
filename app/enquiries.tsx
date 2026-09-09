import { useEffect, useState } from "react";
import { router } from "expo-router";
import { useTheme } from "../lib/Theme";
import { View, Text, StyleSheet, Pressable, ScrollView, Platform, Alert, Share } from "react-native";
import * as Print from "expo-print";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import * as Linking from "expo-linking";
import { accessories, CustomerEnquiry, loadEnquiries, vehicles, loadSession } from "../data/store";

export default function Enquiries() {
  const { colors } = useTheme();
  const [items, setItems] = useState<CustomerEnquiry[]>([]);
  const [allowed, setAllowed] = useState(false);
  useEffect(() => { Promise.all([loadEnquiries(), loadSession()]).then(([loaded, user]) => { if (user?.role !== "super_admin" && !user?.canViewEnquiries) { router.replace("/"); return; } setAllowed(true); setItems(loaded); const due = loaded.filter(item => item.status === "follow_up" && item.followUpAt && new Date(item.followUpAt).getTime() <= Date.now()); if (due.length) Alert.alert("Follow-up calls due", due.map(item => item.customerName).join(", ")); }); }, []);
  if (!allowed) return <View style={s.page} />;
  const csvFor = (item: CustomerEnquiry) => {
    const vehicle = vehicles.find(v => v.id === item.vehicleId);
    const selected = accessories.filter(a => item.accessoryIds.includes(a.id));
    const rows = [
      ["Customer name", item.customerName], ["Phone", item.phone], ["Email", item.email],
      ["Vehicle", `${vehicle?.model || ""} ${vehicle?.variant || ""}`],
      ["Created", new Date(item.createdAt).toLocaleString()], ["Notes", item.notes], ["", ""],
      ["Accessory", "Amount"]
    ];
    selected.forEach(a => rows.push([a.name, String(a.price + a.install)]));
    rows.push(["Subtotal", String(Math.round(item.subtotal))], ["GST", String(Math.round(item.gst))], ["Total", String(Math.round(item.total))]);
    return rows.map(row => row.map(value => `"${value.replace(/"/g, '""')}"`).join(",")).join("\r\n");
  };
  const exportCsv = async (item: CustomerEnquiry) => {
    const filename = `customer-enquiry-${item.id}.csv`;
    const csv = csvFor(item);
    if (Platform.OS === "web") {
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url; anchor.download = filename; anchor.click();
      URL.revokeObjectURL(url);
      return;
    }
    const uri = `${FileSystem.documentDirectory}${filename}`;
    await FileSystem.writeAsStringAsync(uri, csv, { encoding: FileSystem.EncodingType.UTF8 });
    if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: "text/csv", dialogTitle: "Export customer enquiry" });
    else Alert.alert("Export ready", uri);
  };
  const shareEnquiry = async (item: CustomerEnquiry) => {
    const vehicle = vehicles.find(v => v.id === item.vehicleId);
    const message = `Customer enquiry: ${item.customerName}\nPhone: ${item.phone}\nVehicle: ${vehicle?.model} ${vehicle?.variant}\nTotal: ₹${Math.round(item.total).toLocaleString()}\n${item.notes}`;
    if (Platform.OS === "web") {
      if (navigator.share) await navigator.share({ title: "Customer enquiry", text: message });
      else await Linking.openURL(`https://wa.me/?text=${encodeURIComponent(message)}`);
      return;
    }
    await Share.share({ message });
  };
  const shareWhatsApp = async (item: CustomerEnquiry) => {
    const vehicle = vehicles.find(v => v.id === item.vehicleId);
    const message = `Customer enquiry: ${item.customerName}, ${item.phone}, ${vehicle?.model} ${vehicle?.variant}, Total ₹${Math.round(item.total).toLocaleString()}`;
    await Linking.openURL(`whatsapp://send?text=${encodeURIComponent(message)}`);
  };
  const print = async (item: CustomerEnquiry) => {
    const vehicle = vehicles.find(v => v.id === item.vehicleId);
    const selected = accessories.filter(a => item.accessoryIds.includes(a.id));
    const rows = selected.map(a => `<tr><td>${a.name}</td><td>₹${(a.price + a.install).toLocaleString()}</td></tr>`).join("");
    const html = `<h1>Customer Enquiry</h1><p><b>${item.customerName}</b><br/>${item.phone}${item.email ? `<br/>${item.email}` : ""}</p><p>Vehicle: ${vehicle?.model} - ${vehicle?.variant}</p><table>${rows}</table><p>Subtotal: ₹${Math.round(item.subtotal).toLocaleString()}<br/>GST: ₹${Math.round(item.gst).toLocaleString()}<br/><b>Total: ₹${Math.round(item.total).toLocaleString()}</b></p><p>${item.notes}</p>`;
    if (Platform.OS === "web") {
      const printWindow = window.open("", "_blank", "width=800,height=900");
      if (!printWindow) return;
      printWindow.document.write(`<html><head><title>Customer Enquiry - ${item.customerName}</title><style>body{font-family:Arial,sans-serif;padding:32px;color:#3b2024}table{width:100%;border-collapse:collapse;margin:24px 0}td{border-bottom:1px solid #e2dfe0;padding:10px;text-align:left}h1{color:#b5121b}</style></head><body>${html}</body></html>`);
      printWindow.document.close();
      printWindow.focus();
      printWindow.print();
      printWindow.close();
    } else await Print.printAsync({ html });
  };
  return <ScrollView style={[s.page,{backgroundColor:colors.background}]} contentContainerStyle={s.content}>
    <Pressable onPress={() => router.canGoBack() ? router.back() : router.replace("/")}><Text style={[s.back,{color:colors.primary}]}>‹ Back</Text></Pressable>
    <View style={s.heading}><View><Text style={[s.h1,{color:colors.ink}]}>Customer Enquiries</Text><Text style={[s.sub,{color:colors.muted}]}>Saved enquiries for follow-up and printing</Text></View><Pressable style={[s.add,{backgroundColor:colors.primary}]} onPress={() => router.push("/enquiry")}><Text style={s.addText}>+ New</Text></Pressable></View>
    {items.length === 0 ? <Text style={[s.empty,{backgroundColor:colors.surface,color:colors.ink}]}>No enquiries saved yet.</Text> : items.map(item => {
      const vehicle = vehicles.find(v => v.id === item.vehicleId);
      const statusLabel = item.status === "follow_up" ? "Follow-up" : item.status === "contacted" ? "Contacted" : item.status === "closed" ? "Closed" : "New";
      return <View style={[s.card,{backgroundColor:colors.surface}]} key={item.id}><View style={s.cardTop}><View><Text style={[s.name,{color:colors.ink}]}>{item.customerName}</Text><Text style={[s.meta,{color:colors.muted}]}>{item.phone} • {vehicle?.model} {vehicle?.variant}</Text></View><Text style={[s.status, item.status === "follow_up" && s.followUpStatus]}>{statusLabel}</Text></View><Text style={[s.total,{color:colors.ink}]}>₹{Math.round(item.total).toLocaleString()} • {new Date(item.createdAt).toLocaleDateString()}</Text>{item.followUpAt && <Text style={[s.followUp,{color:colors.primary}]}>Follow up: {new Date(item.followUpAt).toLocaleDateString()}</Text>}<View style={[s.actions,{borderTopColor:colors.border}]}><Pressable style={[s.reviewButton,{backgroundColor:colors.softPrimary}]} onPress={() => router.push({ pathname: "/enquiry-review", params: { id: item.id } })}><Text style={[s.reviewText,{color:colors.primary}]}>Open & Review</Text></Pressable><Pressable onPress={() => print(item)}><Text style={[s.printText,{color:colors.primary}]}>Print</Text></Pressable><Pressable onPress={() => exportCsv(item)}><Text style={[s.printText,{color:colors.primary}]}>Export CSV</Text></Pressable><Pressable onPress={() => shareEnquiry(item)}><Text style={[s.printText,{color:colors.primary}]}>Share</Text></Pressable><Pressable onPress={() => shareWhatsApp(item)}><Text style={s.whatsapp}>WhatsApp</Text></Pressable></View></View>;
    })}
  </ScrollView>;
}
const s=StyleSheet.create({page:{flex:1,backgroundColor:"#f6f6f4"},content:{padding:22},back:{fontSize:17,color:"#b5121b",marginBottom:20},heading:{flexDirection:"row",justifyContent:"space-between",alignItems:"flex-start"},h1:{fontSize:30,fontWeight:"800",color:"#3b2024"},sub:{color:"#6f4b50",marginBottom:20},add:{backgroundColor:"#3b2024",paddingVertical:10,paddingHorizontal:14,borderRadius:10},addText:{color:"#fff",fontWeight:"800"},empty:{backgroundColor:"#fff",padding:20,borderRadius:14,color:"#3b2024"},card:{backgroundColor:"#fff",padding:17,borderRadius:16,marginBottom:12},cardTop:{flexDirection:"row",justifyContent:"space-between",gap:12},name:{fontSize:18,fontWeight:"800",color:"#3b2024"},meta:{color:"#6f4b50",marginTop:5},total:{fontWeight:"800",marginTop:10,color:"#3b2024"},status:{backgroundColor:"#fff1f1",color:"#8f0d14",fontSize:12,fontWeight:"800",paddingVertical:5,paddingHorizontal:8,borderRadius:8,height:28},followUpStatus:{backgroundColor:"#fff1f1",color:"#b5121b"},followUp:{color:"#b5121b",fontWeight:"700",marginTop:6},actions:{borderTopWidth:1,borderTopColor:"#e2dfe0",marginTop:13,paddingTop:12,flexDirection:"row",flexWrap:"wrap",gap:18},reviewButton:{backgroundColor:"#3b2024",paddingVertical:7,paddingHorizontal:10,borderRadius:8},reviewText:{color:"#fff",fontWeight:"800"},printText:{fontWeight:"700",color:"#b5121b"},whatsapp:{fontWeight:"700",color:"#15803d"}});
