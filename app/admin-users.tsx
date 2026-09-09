import { useEffect, useState } from "react";
import { router } from "expo-router";
import { View, Text, StyleSheet, Pressable, ScrollView, TextInput, Alert, Switch } from "react-native";
import { AppUser, Branch, loadBranches, loadSession, loadUsers, saveUser, UserRole } from "../data/store";
import { colors, common } from "../lib/ui";
import { PasswordEye } from "../lib/PasswordEye";
import { useTheme } from "../lib/Theme";

type PermissionKey = "canViewEnquiries" | "canViewReports" | "canViewUsers" | "canManageAccessoryPrices" | "canManageStock";
const permissionOptions: { key: PermissionKey; label: string }[] = [
  { key: "canViewEnquiries", label: "View all enquiries" },
  { key: "canViewReports", label: "View reports" },
  { key: "canViewUsers", label: "View user accounts" },
  { key: "canManageAccessoryPrices", label: "Edit accessory prices" },
  { key: "canManageStock", label: "Manage/add stock" }
];

export default function AdminUsers() {
  const { colors: themeColors } = useTheme();
  const [users, setUsers] = useState<AppUser[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editPassword, setEditPassword] = useState("");
  const [showCreatePassword, setShowCreatePassword] = useState(false);
  const [showEditPassword, setShowEditPassword] = useState(false);
  const [name, setName] = useState(""); const [email, setEmail] = useState(""); const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>("admin"); const [branchId, setBranchId] = useState<string | null>(null);
  const [canManageUsers, setCanManageUsers] = useState(false);
  const refresh = async () => { setUsers(await loadUsers()); setBranches(await loadBranches()); };
  useEffect(() => { loadSession().then(user => { if (!user || (user.role !== "super_admin" && !user.canViewUsers)) { router.replace("/"); return; } setCanManageUsers(user.role === "super_admin"); }); refresh(); }, []);
  const add = async () => {
    if (!canManageUsers) return;
    if (!name.trim() || !email.trim() || password.length < 6) { Alert.alert("Complete the form", "Enter a name, email and password of at least 6 characters."); return; }
    if (users.some(user => user.email.toLowerCase() === email.trim().toLowerCase())) { Alert.alert("Email already exists", "Use a different login email."); return; }
    await saveUser({
      id: Date.now().toString(), name: name.trim(), email: email.trim(), password, role, branchId, active: true,
      canViewEnquiries: false, canViewReports: false, canViewUsers: false, canManageAccessoryPrices: false, canManageStock: false
    });
    setName(""); setEmail(""); setPassword(""); await refresh();
  };
  const startEdit = (user: AppUser) => {
    setEditingId(user.id);
    setEditName(user.name);
    setEditPassword("");
  };
  const saveEdit = async (user: AppUser) => {
    if (!canManageUsers) return;
    if (!editName.trim()) { Alert.alert("Name required", "Enter a name for this account."); return; }
    if (editPassword && editPassword.length < 6) { Alert.alert("Password too short", "Use at least 6 characters."); return; }
    await saveUser({ ...user, name: editName.trim(), password: editPassword || user.password });
    setEditingId(null);
    setEditName("");
    setEditPassword("");
    await refresh();
  };
  const togglePermission = async (user: AppUser, key: PermissionKey) => {
    if (!canManageUsers) return;
    await saveUser({ ...user, [key]: !user[key] });
    await refresh();
  };
  return <ScrollView style={[common.page,{backgroundColor:themeColors.background}]} contentContainerStyle={common.content}>
    <Pressable onPress={() => router.canGoBack() ? router.back() : router.replace("/")}><Text style={[common.back,{color:themeColors.primary}]}>‹  Back</Text></Pressable>
    <Text style={[common.title,{color:themeColors.ink}]}>Users & access</Text><Text style={[common.subtitle,{color:themeColors.muted}]}>Create login accounts for admins and users.</Text>
    {canManageUsers && <View style={[s.form,{backgroundColor:themeColors.surface,borderColor:themeColors.border}]}><Text style={[s.label,{color:themeColors.ink}]}>New account</Text>
      <TextInput style={[s.input,{backgroundColor:themeColors.background,color:themeColors.ink}]} placeholder="Full name" placeholderTextColor={themeColors.muted} value={name} onChangeText={setName} />
      <TextInput style={[s.input,{backgroundColor:themeColors.background,color:themeColors.ink}]} placeholder="Login email" placeholderTextColor={themeColors.muted} autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
      <View style={s.passwordWrap}><TextInput style={[s.passwordInput,{backgroundColor:themeColors.background,color:themeColors.ink}]} placeholder="Temporary password (6+ characters)" placeholderTextColor={themeColors.muted} secureTextEntry={!showCreatePassword} value={password} onChangeText={setPassword} /><PasswordEye enabled={password.length > 0} visible={showCreatePassword} onPress={() => setShowCreatePassword(value => !value)} /></View>
      <View style={s.roleRow}>{(["admin", "user"] as UserRole[]).map(item => <Pressable key={item} style={[s.role, role === item && s.selected]} onPress={() => setRole(item)}><Text style={[s.roleText, role === item && s.selectedText]}>{item === "admin" ? "Admin" : "User"}</Text></Pressable>)}</View>
      {branches.length > 0 && <><Text style={s.label}>Branch assignment</Text><View style={s.roleRow}>{branches.map(branch => <Pressable key={branch.id} style={[s.role, branchId === branch.id && s.selected]} onPress={() => setBranchId(branch.id)}><Text style={[s.roleText, branchId === branch.id && s.selectedText]}>{branch.name}</Text></Pressable>)}</View></>}
      <Pressable style={s.button} onPress={add}><Text style={s.buttonText}>Create login account</Text></Pressable>
    </View>}
    {users.map(user => <View style={[s.card,{backgroundColor:themeColors.surface,borderColor:themeColors.border}]} key={user.id}>
      {editingId === user.id ? <View>
        <Text style={s.label}>Edit account</Text>
        <TextInput style={s.input} placeholder="Full name" value={editName} onChangeText={setEditName} />
        <View style={s.passwordWrap}><TextInput style={s.passwordInput} placeholder="New password (leave blank to keep current)" secureTextEntry={!showEditPassword} value={editPassword} onChangeText={setEditPassword} /><PasswordEye enabled={editPassword.length > 0} visible={showEditPassword} onPress={() => setShowEditPassword(value => !value)} /></View>
        <View style={s.editActions}><Pressable style={s.button} onPress={() => saveEdit(user)}><Text style={s.buttonText}>Save changes</Text></Pressable><Pressable style={s.cancel} onPress={() => setEditingId(null)}><Text style={s.cancelText}>Cancel</Text></Pressable></View>
      </View> : <View>
        <View style={s.cardTop}><Text style={s.name}>{user.name}</Text><Text style={s.badge}>{user.role.replace("_", " ")}</Text></View>
        <Text style={s.meta}>{user.email}{user.branchId ? `  •  ${branches.find(branch => branch.id === user.branchId)?.name || "Branch"}` : ""}</Text>
        {canManageUsers && <Pressable style={s.editButton} onPress={() => startEdit(user)}><Text style={s.editText}>Edit name / password</Text></Pressable>}
        {user.role === "super_admin" ? <Text style={s.fullAccess}>Full access to every module</Text> : <View style={s.permissions}>
          {permissionOptions.map(permission => <View style={s.permissionRow} key={permission.key}>
            <Text style={s.permissionText}>{permission.label}</Text>
            <Switch disabled={!canManageUsers} value={user[permission.key]} onValueChange={() => togglePermission(user, permission.key)} />
          </View>)}
        </View>}
      </View>}
    </View>)}
  </ScrollView>;
}
const s=StyleSheet.create({form:{backgroundColor:"#fff",padding:18,borderRadius:16,borderWidth:1,borderColor:colors.border,marginBottom:18},label:{fontWeight:"800",color:colors.ink,marginBottom:10},input:{borderWidth:1,borderColor:colors.border,borderRadius:11,padding:13,fontSize:15,marginBottom:10},passwordWrap:{position:"relative",marginBottom:10},passwordInput:{borderWidth:1,borderColor:colors.border,borderRadius:11,padding:13,paddingRight:48,fontSize:15},roleRow:{flexDirection:"row",flexWrap:"wrap",gap:8,marginBottom:12},role:{paddingVertical:10,paddingHorizontal:12,borderRadius:10,borderWidth:1,borderColor:colors.border},selected:{backgroundColor:colors.softBlue,borderColor:colors.primary},roleText:{color:colors.muted,fontWeight:"700"},selectedText:{color:colors.primary},button:{backgroundColor:colors.primary,padding:14,borderRadius:11,alignItems:"center"},buttonText:{color:"#fff",fontWeight:"800"},card:{backgroundColor:"#fff",padding:16,borderRadius:14,borderWidth:1,borderColor:colors.border,marginBottom:10},cardTop:{flexDirection:"row",justifyContent:"space-between",alignItems:"center"},name:{fontWeight:"800",fontSize:17,color:colors.ink},badge:{color:colors.primary,fontWeight:"800",textTransform:"uppercase",fontSize:11},meta:{color:colors.muted,marginTop:6},editButton:{marginTop:12,paddingVertical:9,paddingHorizontal:11,borderRadius:9,backgroundColor:"#eef2ff",alignSelf:"flex-start"},editText:{color:"#3730a3",fontWeight:"800",fontSize:13},editActions:{flexDirection:"row",alignItems:"center",gap:10},cancel:{padding:14,borderRadius:11,borderWidth:1,borderColor:colors.border},cancelText:{color:colors.ink,fontWeight:"800"},permissions:{marginTop:14,gap:8},permissionRow:{paddingVertical:8,paddingHorizontal:10,borderRadius:9,backgroundColor:colors.softBlue,flexDirection:"row",alignItems:"center",justifyContent:"space-between"},permissionText:{color:colors.primary,fontWeight:"800",fontSize:13},fullAccess:{marginTop:14,color:colors.primary,fontWeight:"800"}});
