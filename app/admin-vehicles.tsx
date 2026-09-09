import { useEffect, useState } from "react";
import { router } from "expo-router";
import { View,Text,StyleSheet,TextInput,Pressable,ScrollView } from "react-native";
import { vehicles, addVehicle, loadSession } from "../data/store";
import { useTheme } from "../lib/Theme";
export default function Vehicles(){
  const { colors } = useTheme();
 const [model,setModel]=useState(""); const [variant,setVariant]=useState("");
 useEffect(() => { loadSession().then(user => { if (!user || user.role === "user") router.replace("/"); }); }, []);
 const save=()=>{if(!model||!variant)return; addVehicle({id:Date.now(),model,variant,year:2026});setModel("");setVariant("")};
 return <ScrollView style={[s.page,{backgroundColor:colors.background}]} contentContainerStyle={s.c}>
 <Text style={[s.h1,{color:colors.ink}]}>Vehicle Master</Text><Text style={[s.sub,{color:colors.muted}]}>Add models and variants</Text>
 <TextInput style={[s.input,{backgroundColor:colors.surface,borderColor:colors.border,color:colors.ink}]} placeholder="Vehicle model" placeholderTextColor={colors.muted} value={model} onChangeText={setModel}/>
 <TextInput style={[s.input,{backgroundColor:colors.surface,borderColor:colors.border,color:colors.ink}]} placeholder="Variant" placeholderTextColor={colors.muted} value={variant} onChangeText={setVariant}/>
 <Pressable style={[s.btn,{backgroundColor:colors.primary}]} onPress={save}><Text style={s.bt}>+ Add Vehicle</Text></Pressable>
 {vehicles.map(v=><View style={[s.row,{backgroundColor:colors.surface}]} key={v.id}><Text style={[s.name,{color:colors.ink}]}>{v.model}</Text><Text style={[s.meta,{color:colors.muted}]}>{v.variant} • {v.year}</Text></View>)}
 </ScrollView>
}
const s=StyleSheet.create({page:{flex:1,backgroundColor:"#f6f6f4"},c:{padding:22},h1:{fontSize:30,fontWeight:"800",color:"#3b2024"},sub:{color:"#6f4b50",marginBottom:20},input:{backgroundColor:"#fff",borderWidth:1,borderColor:"#e2dfe0",padding:15,borderRadius:12,marginBottom:12,fontSize:16,color:"#3b2024"},btn:{backgroundColor:"#3b2024",padding:16,borderRadius:12,alignItems:"center",marginBottom:20},bt:{color:"#fff",fontWeight:"700"},row:{backgroundColor:"#fff",padding:16,borderRadius:14,marginBottom:10},name:{fontSize:17,fontWeight:"700",color:"#3b2024"},meta:{color:"#6f4b50",marginTop:4}});