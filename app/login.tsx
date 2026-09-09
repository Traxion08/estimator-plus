import { useEffect, useState } from "react";
import { router } from "expo-router";
import { View, Text, TextInput, Pressable, StyleSheet, Alert } from "react-native";
import { StatusBar } from "expo-status-bar";
import { AppUser, authenticate, loadUsers } from "../data/store";
import { shadow } from "../lib/ui";
import { BrandLogo } from "../lib/BrandLogo";
import { PasswordEye } from "../lib/PasswordEye";

export default function Login() {
  const [email, setEmail] = useState("admin@accessory.local");
  const [password, setPassword] = useState("admin123");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [accounts, setAccounts] = useState<AppUser[]>([]);
  const [showAccounts, setShowAccounts] = useState(false);
  useEffect(() => { loadUsers().then(setAccounts); }, []);
  const submit = async () => {
    setBusy(true);
    const user = await authenticate(email, password);
    setBusy(false);
    if (!user) {
      Alert.alert("Login failed", "Check your email and password.");
      return;
    }
    router.replace("/");
  };
  return <View style={s.page}><StatusBar style="light" /><View style={s.panel}>
    <View style={s.logoWrap}><BrandLogo centered /></View>
    <Text style={s.title} selectable={false}>Welcome back</Text>
    <Text style={s.sub} selectable={false}>Sign in to manage estimates and customer enquiries.</Text>
    <TextInput style={s.input} placeholder="Email" placeholderTextColor="#c7cbd1" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
    <View style={s.passwordWrap}><TextInput style={s.passwordInput} placeholder="Password" placeholderTextColor="#9ca3af" secureTextEntry={!showPassword} value={password} onChangeText={setPassword} /><PasswordEye enabled={password.length > 0} visible={showPassword} onPress={() => setShowPassword(value => !value)} color="#f3f4f6" /></View>
    <Pressable style={s.button} disabled={busy} onPress={submit}><Text style={s.buttonText}>{busy ? "Signing in..." : "Sign in"}</Text></Pressable>
    <Pressable style={s.accountPicker} onPress={() => setShowAccounts(value => !value)}>
      <Text style={s.accountPickerText} selectable={false}>{showAccounts ? "Choose an account" : "Sign in as another account"}</Text>
    </Pressable>
    {showAccounts && <View style={s.accountList}>{accounts.filter(account => account.active).map(account => <Pressable key={account.id} style={s.accountOption} onPress={() => { setEmail(account.email); setPassword(""); setShowPassword(false); setShowAccounts(false); }}>
      <View style={s.accountAvatar}><Text style={s.accountAvatarText}>{account.name.charAt(0).toUpperCase()}</Text></View>
      <View style={s.accountCopy}><Text style={s.accountName}>{account.name}</Text><Text style={s.accountMeta}>{account.email}</Text></View>
      <View style={s.roleBadge}><Text style={s.roleBadgeText}>{account.role === "super_admin" ? "SUPER ADMIN" : account.role.toUpperCase()}</Text></View>
    </Pressable>)}</View>}
    <Text style={s.hint} selectable={false}>Use your assigned account credentials to sign in.</Text>
  </View></View>;
}
const s=StyleSheet.create({
  page:{flex:1,backgroundColor:"#25272b",justifyContent:"center",alignItems:"center",padding:24,userSelect:"none"},
  panel:{backgroundColor:"#34373d",padding:30,borderRadius:24,maxWidth:440,width:"100%",alignSelf:"center",borderWidth:1,borderColor:"#4a4e56",...shadow,userSelect:"none"},
  logoWrap:{alignItems:"center",marginBottom:12,userSelect:"none"},
  title:{fontSize:32,fontWeight:"900",color:"#fff",marginTop:12,textAlign:"center",letterSpacing:0.3,userSelect:"none"},
  sub:{color:"#c7cbd1",lineHeight:21,marginTop:7,marginBottom:24,textAlign:"center",userSelect:"none"},
  input:{borderWidth:1,borderColor:"#5a5f68",backgroundColor:"#292c31",color:"#fff",borderRadius:12,padding:15,fontSize:16,marginBottom:12,textAlign:"center"},
  passwordWrap:{position:"relative",marginBottom:12},
  passwordInput:{borderWidth:1,borderColor:"#5a5f68",backgroundColor:"#292c31",color:"#fff",borderRadius:12,padding:15,paddingRight:50,fontSize:16,textAlign:"center"},
  button:{backgroundColor:"#d71920",padding:16,borderRadius:12,alignItems:"center",marginTop:4},
  buttonText:{color:"#fff",fontWeight:"900",fontSize:17,letterSpacing:0.3},
  hint:{color:"#9da3ad",fontSize:12,marginTop:18,textAlign:"center",userSelect:"none"},
  accountPicker:{alignItems:"center",paddingVertical:10,marginTop:2,marginBottom:2,cursor:"pointer"},
  accountPickerText:{color:"#f3c5c8",fontWeight:"800",fontSize:14,textDecorationLine:"underline",userSelect:"none"},
  accountList:{borderWidth:1,borderColor:"#5a5f68",borderRadius:14,marginBottom:12,overflow:"hidden",backgroundColor:"#292c31"},
  accountOption:{flexDirection:"row",alignItems:"center",padding:12,borderBottomWidth:1,borderBottomColor:"#4a4e56"},
  accountAvatar:{width:32,height:32,borderRadius:16,backgroundColor:"#4b2529",alignItems:"center",justifyContent:"center",marginRight:10},
  accountAvatarText:{color:"#fff",fontWeight:"900"},
  accountCopy:{flex:1},
  accountName:{color:"#fff",fontWeight:"800"},
  accountMeta:{color:"#c7cbd1",fontSize:11,marginTop:3},
  roleBadge:{borderWidth:1,borderColor:"#75565a",borderRadius:8,paddingVertical:4,paddingHorizontal:6},
  roleBadgeText:{color:"#f3c5c8",fontSize:9,fontWeight:"900"}
});
