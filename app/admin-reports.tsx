import { router } from "expo-router";
import { View, Text, StyleSheet, Pressable, Animated } from "react-native";
import { useEffect, useState, useMemo } from "react";
import Ionicons from "@expo/vector-icons/Ionicons";
import { AppUser, CustomerEnquiry, loadEnquiries, loadSession, loadVehicles, Vehicle } from "../data/store";
import { useTheme } from "../lib/Theme";
import { Navbar, useFloatingHeader } from "../lib/Navbar";
import { BottomBar } from "../lib/BottomBar";
import { formatINR } from "../lib/QuotationPdf";

export default function AdminReports() {
  const { colors, mode } = useTheme();
  const { scrollY, onScroll, headerSpacer, isDesktop } = useFloatingHeader();

  const [items, setItems] = useState<CustomerEnquiry[]>([]);
  const [vehiclesList, setVehiclesList] = useState<Vehicle[]>([]);
  const [user, setUser] = useState<AppUser | null>(null);

  useEffect(() => {
    Promise.all([loadEnquiries(), loadSession(), loadVehicles()]).then(
      ([loaded, session, vehicles]) => {
        if (session?.role !== "super_admin" && !session?.canViewReports) {
          router.replace("/");
          return;
        }
        setItems(loaded);
        setUser(session);
        setVehiclesList(vehicles);
      }
    );
  }, []);

  const totalRevenue = useMemo(() => items.reduce((sum, i) => sum + i.total, 0), [items]);

  // Enquiries by team member
  const byOwner = useMemo(() => {
    return items.reduce<Record<string, { count: number; total: number }>>((result, item) => {
      const name = item.createdByName || "Sales Consultant";
      if (!result[name]) result[name] = { count: 0, total: 0 };
      result[name].count += 1;
      result[name].total += item.total;
      return result;
    }, {});
  }, [items]);

  const maxOwnerCount = Math.max(1, ...Object.values(byOwner).map(v => v.count));

  // Enquiries by status
  const byStatus = useMemo(() => {
    const counts: Record<CustomerEnquiry["status"], number> = {
      new: 0,
      follow_up: 0,
      contacted: 0,
      closed: 0,
      billed: 0,
      reverted: 0
    };
    items.forEach(i => {
      if (counts[i.status] !== undefined) counts[i.status] += 1;
      else counts.new += 1;
    });
    return counts;
  }, [items]);

  // Enquiries by vehicle model
  const byVehicle = useMemo(() => {
    const counts: Record<string, number> = {};
    items.forEach(i => {
      const v = vehiclesList.find(item => item.id === i.vehicleId);
      const name = v ? v.model : "Other Model";
      counts[name] = (counts[name] || 0) + 1;
    });
    return counts;
  }, [items, vehiclesList]);

  const maxVehicleCount = Math.max(1, ...Object.values(byVehicle));

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <Navbar user={user} title="Analytics & Reports" showBack scrollY={scrollY} />

      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={[
          styles.scrollContainer,
          !isDesktop && { paddingTop: headerSpacer, paddingBottom: 108 },
          isDesktop && styles.desktopContainer
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Summary Banner */}
        <View style={[styles.summaryBanner, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.bannerCol}>
            <Text style={[styles.bannerSub, { color: colors.muted }]}>TOTAL QUOTED PIPELINE</Text>
            <Text style={[styles.bannerValue, { color: colors.primary }]}>
              {formatINR(totalRevenue)}
            </Text>
            <Text style={[styles.bannerMeta, { color: colors.muted }]}>
              Across {items.length} logged customer enquiries
            </Text>
          </View>

          <View style={styles.kpiRow}>
            <View style={[styles.kpiCard, { backgroundColor: colors.surfaceSubtle }]}>
              <Text style={[styles.kpiValue, { color: colors.ink }]}>{byStatus.closed + byStatus.billed}</Text>
              <Text style={[styles.kpiLabel, { color: colors.success }]}>Won / Billed</Text>
            </View>
            <View style={[styles.kpiCard, { backgroundColor: colors.surfaceSubtle }]}>
              <Text style={[styles.kpiValue, { color: colors.ink }]}>{byStatus.follow_up}</Text>
              <Text style={[styles.kpiLabel, { color: colors.warning }]}>Follow-ups</Text>
            </View>
            <View style={[styles.kpiCard, { backgroundColor: colors.surfaceSubtle }]}>
              <Text style={[styles.kpiValue, { color: colors.ink }]}>{byStatus.new}</Text>
              <Text style={[styles.kpiLabel, { color: colors.primary }]}>New Leads</Text>
            </View>
          </View>
        </View>

        {/* Section 1: Sales Team Leaderboard */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.cardHeader}>
            <Ionicons name="people" size={20} color={colors.primary} />
            <Text style={[styles.cardTitle, { color: colors.ink }]}>Sales Team Quotations</Text>
          </View>

          <View style={styles.ownerList}>
            {Object.entries(byOwner).map(([name, data]) => {
              const percentage = Math.round((data.count / maxOwnerCount) * 100);
              return (
                <View key={name} style={styles.ownerRow}>
                  <View style={styles.ownerInfoRow}>
                    <Text style={[styles.ownerName, { color: colors.ink }]}>{name}</Text>
                    <View style={styles.ownerMeta}>
                      <Text style={[styles.ownerTotal, { color: colors.primary }]}>
                        {formatINR(data.total)}
                      </Text>
                      <Text style={[styles.ownerCount, { color: colors.muted }]}>
                        • {data.count} quotes
                      </Text>
                    </View>
                  </View>

                  <View style={[styles.progressBarTrack, { backgroundColor: colors.surfaceSubtle }]}>
                    <View
                      style={[
                        styles.progressBarFill,
                        { backgroundColor: colors.primary, width: `${percentage}%` }
                      ]}
                    />
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        {/* Section 2: Demand By Vehicle Model */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.cardHeader}>
            <Ionicons name="car-sport" size={20} color={colors.info} />
            <Text style={[styles.cardTitle, { color: colors.ink }]}>Accessories Demand by Vehicle</Text>
          </View>

          <View style={styles.ownerList}>
            {Object.entries(byVehicle).map(([vName, count]) => {
              const percentage = Math.round((count / maxVehicleCount) * 100);
              return (
                <View key={vName} style={styles.ownerRow}>
                  <View style={styles.ownerInfoRow}>
                    <Text style={[styles.ownerName, { color: colors.ink }]}>{vName}</Text>
                    <Text style={[styles.ownerTotal, { color: colors.info }]}>{count} Estimates</Text>
                  </View>

                  <View style={[styles.progressBarTrack, { backgroundColor: colors.surfaceSubtle }]}>
                    <View
                      style={[
                        styles.progressBarFill,
                        { backgroundColor: colors.info, width: `${percentage}%` }
                      ]}
                    />
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        {/* Quick Link to Enquiries */}
        <Pressable
          style={({ pressed }) => [
            styles.enquiriesLinkCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
            pressed && { opacity: 0.85 }
          ]}
          onPress={() => router.push("/enquiries")}
        >
          <View style={styles.linkCardLeft}>
            <Ionicons name="receipt" size={24} color={colors.primary} />
            <View>
              <Text style={[styles.linkCardTitle, { color: colors.ink }]}>
                Browse Detailed Customer Quotations
              </Text>
              <Text style={[styles.linkCardSub, { color: colors.muted }]}>
                Open full customer records, update follow-up schedules, print PDF quotes, and export CSV logs.
              </Text>
            </View>
          </View>
          <Ionicons name="arrow-forward" size={20} color={colors.primary} />
        </Pressable>
      </Animated.ScrollView>

      <BottomBar user={user} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1
  },
  scrollContainer: {
    padding: 16,
    paddingBottom: 60
  },
  desktopContainer: {
    maxWidth: 1000,
    width: "100%",
    alignSelf: "center",
    padding: 24
  },
  summaryBanner: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 24,
    marginBottom: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 16,
    shadowColor: "#0F172A",
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2
  },
  bannerCol: {
    flex: 1,
    minWidth: 240
  },
  bannerSub: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.8
  },
  bannerValue: {
    fontSize: 28,
    fontWeight: "900",
    marginTop: 4
  },
  bannerMeta: {
    fontSize: 12,
    marginTop: 4
  },
  kpiRow: {
    flexDirection: "row",
    gap: 10,
    flexWrap: "wrap"
  },
  kpiCard: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    alignItems: "center",
    minWidth: 80
  },
  kpiValue: {
    fontSize: 18,
    fontWeight: "900"
  },
  kpiLabel: {
    fontSize: 10.5,
    fontWeight: "800",
    marginTop: 2
  },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 20,
    marginBottom: 20,
    shadowColor: "#0F172A",
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 16
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "800"
  },
  ownerList: {
    gap: 14
  },
  ownerRow: {
    gap: 6
  },
  ownerInfoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center"
  },
  ownerName: {
    fontSize: 14,
    fontWeight: "700"
  },
  ownerMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4
  },
  ownerTotal: {
    fontSize: 14,
    fontWeight: "800"
  },
  ownerCount: {
    fontSize: 12
  },
  progressBarTrack: {
    height: 8,
    borderRadius: 4,
    overflow: "hidden"
  },
  progressBarFill: {
    height: "100%",
    borderRadius: 4
  },
  enquiriesLinkCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 14
  },
  linkCardLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    flex: 1
  },
  linkCardTitle: {
    fontSize: 15,
    fontWeight: "800"
  },
  linkCardSub: {
    fontSize: 12,
    marginTop: 2,
    lineHeight: 16
  }
});
