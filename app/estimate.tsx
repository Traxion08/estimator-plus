import { useEffect, useMemo, useState, useCallback, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Animated,
  ScrollView,
  TextInput,
  Modal,
  useWindowDimensions,
  Platform,
  Image
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  Accessory,
  AccessoryPack,
  CustomerEnquiry,
  Vehicle,
  loadAccessories,
  loadAccessoryPacks,
  saveAccessoryPack,
  deleteAccessoryPack,
  loadEnquiries,
  loadStock,
  loadVehicles,
  loadSession,
  finalizeAndBillOrder,
  revertBilledOrderStock,
  AppUser,
  subscribeToRealtime
} from "../data/store";
import { useTheme } from "../lib/Theme";
import { Navbar, useFloatingHeader } from "../lib/Navbar";
import { customAlert, showConfirm } from "../lib/CustomAlert";
import { BottomBar } from "../lib/BottomBar";
import { formatINR, printQuotation, shareQuotationWithPictures } from "../lib/QuotationPdf";
import { pickAccessoryImage } from "../lib/accessoryImage";
import { calculateEstimate, TaxMode } from "../services/pricing/estimateCalculator";
import * as Linking from "expo-linking";

export default function Estimate() {
  const { colors, mode } = useTheme();
  const { width } = useWindowDimensions();
  const { scrollY, onScroll, headerSpacer, isDesktop: isHeaderDesktop } = useFloatingHeader();
  const isDesktop = width >= 1024;
  const isTablet = width >= 768;

  const params = useLocalSearchParams<{
    vehicle?: string;
    customerName?: string;
    phone?: string;
    email?: string;
    notes?: string;
    vinNumber?: string;
  }>();

  const paramStr = (val?: string | string[]) =>
    Array.isArray(val) ? val[0] || "" : val || "";

  const punchedCustomerName = paramStr(params.customerName);
  const punchedPhone = paramStr(params.phone);
  const punchedEmail = paramStr(params.email);
  const punchedNotes = paramStr(params.notes);
  const punchedVehicle = paramStr(params.vehicle);
  const punchedVin = paramStr(params.vinNumber);

  const [user, setUser] = useState<AppUser | null>(null);
  const [vehiclesList, setVehiclesList] = useState<Vehicle[]>([]);
  const [accessoryList, setAccessoryList] = useState<Accessory[]>([]);
  const [stockTotals, setStockTotals] = useState<Record<string, number>>({});
  const [customPacks, setCustomPacks] = useState<AccessoryPack[]>([]);
  const [enquiriesList, setEnquiriesList] = useState<CustomerEnquiry[]>([]);
  const [previewAccessory, setPreviewAccessory] = useState<Accessory | null>(null);

  const [selectedVehicleId, setSelectedVehicleId] = useState<string | number>("");
  const [selectedItems, setSelectedItems] = useState<Record<string, number>>({});
  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>({});
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");
  const [vehicleSearch, setVehicleSearch] = useState("");
  const [discountAmount, setDiscountAmount] = useState<string>("0");
  const [taxMode, setTaxMode] = useState<TaxMode>("intrastate");
  const [gstOverride, setGstOverride] = useState<string>("");

  // Add Custom Pack modal state
  const [showAddPackModal, setShowAddPackModal] = useState(false);
  const [newPackName, setNewPackName] = useState("");
  const [newPackAccIds, setNewPackAccIds] = useState<string[]>([]);

  // Finalize & Bill modal state
  const [showBillModal, setShowBillModal] = useState(false);
  const [billCustomerName, setBillCustomerName] = useState("");
  const [billPhone, setBillPhone] = useState("");
  const [billRef, setBillRef] = useState("");
  const [billNotes, setBillNotes] = useState("");
  const [billProofUrl, setBillProofUrl] = useState("");
  const [isBilling, setIsBilling] = useState(false);

  // Manager Billed Orders & Revert modal state
  const [showBilledListModal, setShowBilledListModal] = useState(false);

  const canRevertStock =
    user?.role === "super_admin" || user?.role === "admin" || user?.canManageStock;

  const refreshStockAndBills = useCallback(async () => {
    const [records, enquiries] = await Promise.all([loadStock(), loadEnquiries()]);
    const totals: Record<string, number> = {};
    records.forEach(r => {
      const key = String(r.accessoryId);
      totals[key] = (totals[key] || 0) + r.quantity;
    });
    setStockTotals(totals);
    setEnquiriesList(enquiries);
  }, []);

  const selectedVehicleIdRef = useRef<string | number>("");
  const appliedPunchedVehicleRef = useRef(false);

  useEffect(() => {
    selectedVehicleIdRef.current = selectedVehicleId;
  }, [selectedVehicleId]);

  useEffect(() => {
    loadSession().then(setUser);
    loadVehicles().then(items => {
      setVehiclesList(items);
      if (
        !appliedPunchedVehicleRef.current &&
        punchedVehicle &&
        items.some(v => String(v.id) === String(punchedVehicle))
      ) {
        appliedPunchedVehicleRef.current = true;
        setSelectedVehicleId(punchedVehicle);
      } else if (
        items.length > 0 &&
        !items.some(v => String(v.id) === String(selectedVehicleIdRef.current))
      ) {
        setSelectedVehicleId(items[0].id);
      }
    });
    loadAccessories().then(setAccessoryList);
    loadAccessoryPacks().then(setCustomPacks);
    refreshStockAndBills();

    // Live real-time sync with Supabase
    const unsubscribe = subscribeToRealtime((table) => {
      if (table === "vehicles") {
        loadVehicles().then(items => {
          setVehiclesList(items);
          if (
            items.length > 0 &&
            !items.some(v => String(v.id) === String(selectedVehicleIdRef.current))
          ) {
            setSelectedVehicleId(items[0].id);
          }
        });
      }
      if (table === "accessories") {
        loadAccessories().then(setAccessoryList);
      }
      if (table === "stock_records" || table === "enquiries") {
        refreshStockAndBills();
      }
    });

    return unsubscribe;
  }, [punchedVehicle, refreshStockAndBills]);

  const selectedVehicle = useMemo(
    () => vehiclesList.find(v => String(v.id) === String(selectedVehicleId)) || vehiclesList[0],
    [vehiclesList, selectedVehicleId]
  );

  // Compatible accessories for selected vehicle
  const compatibleAccessories = useMemo(() => {
    if (!selectedVehicleId) return accessoryList;
    return accessoryList.filter(
      a => !a.vehicleIds || a.vehicleIds.length === 0 || a.vehicleIds.map(String).includes(String(selectedVehicleId))
    );
  }, [accessoryList, selectedVehicleId]);

  // Categories list
  const categories = useMemo(() => {
    const set = new Set<string>();
    compatibleAccessories.forEach(a => {
      if (a.category) set.add(a.category);
    });
    return ["all", ...Array.from(set).sort()];
  }, [compatibleAccessories]);

  // Filtered accessories
  const filteredAccessories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return compatibleAccessories.filter(a => {
      const matchesSearch =
        !q ||
        a.name.toLowerCase().includes(q) ||
        a.code.toLowerCase().includes(q) ||
        (a.category && a.category.toLowerCase().includes(q));
      const matchesCat = activeCategory === "all" || a.category === activeCategory;
      return matchesSearch && matchesCat;
    });
  }, [compatibleAccessories, searchQuery, activeCategory]);

  // Filtered vehicles
  const filteredVehicles = useMemo(() => {
    const q = vehicleSearch.trim().toLowerCase();
    if (!q) return vehiclesList;
    return vehiclesList.filter(
      v =>
        v.model.toLowerCase().includes(q) ||
        v.variant.toLowerCase().includes(q) ||
        (v.category && v.category.toLowerCase().includes(q))
    );
  }, [vehiclesList, vehicleSearch]);

  // Toggle accessory
  const toggleItem = (id: string | number) => {
    const key = String(id);
    setSelectedItems(prev => {
      const next = { ...prev };
      if (next[key]) {
        delete next[key];
      } else {
        next[key] = 1;
      }
      return next;
    });
  };

  const updateQuantity = (id: string | number, delta: number) => {
    const key = String(id);
    setSelectedItems(prev => {
      const current = prev[key] || 0;
      const nextQty = current + delta;
      const next = { ...prev };
      if (nextQty <= 0) {
        delete next[key];
      } else {
        next[key] = nextQty;
      }
      return next;
    });
  };

  // Calculations
  const selectedList = useMemo(() => {
    return Object.keys(selectedItems)
      .map(idStr => {
        const accessory = accessoryList.find(a => String(a.id) === String(idStr));
        if (!accessory) return null;
        const variantSku = selectedVariants[idStr];
        const activeVariant =
          accessory.variants?.find(v => v.sku === variantSku) || accessory.variants?.[0];
        const effectiveAccessory: Accessory = activeVariant
          ? {
              ...accessory,
              name: `${accessory.name} (${activeVariant.color})`,
              code: activeVariant.sku || accessory.code,
              price:
                activeVariant.price !== null &&
                activeVariant.price !== undefined &&
                String(activeVariant.price).trim() !== "" &&
                Number.isFinite(Number(activeVariant.price))
                  ? Number(activeVariant.price)
                  : accessory.price,
            }
          : accessory;
        return {
          accessory: effectiveAccessory,
          quantity: selectedItems[idStr] || 1,
          selectedVariant: activeVariant,
        };
      })
      .filter(Boolean) as { accessory: Accessory; quantity: number; selectedVariant?: any }[];
  }, [selectedItems, accessoryList, selectedVariants]);

  const estimateTotals = useMemo(() => {
    const parsedOverride =
      gstOverride.trim() !== "" && Number.isFinite(Number(gstOverride))
        ? Number(gstOverride)
        : null;
    return calculateEstimate(selectedList, Number(discountAmount) || 0, {
      taxMode,
      gstRateOverride: parsedOverride
    });
  }, [selectedList, discountAmount, taxMode, gstOverride]);

  const {
    partsSubtotal,
    labourSubtotal,
    approvedDiscount: discount,
    netTaxableAmount: taxableAmount,
    gstTotal,
    cgstTotal,
    sgstTotal,
    igstTotal,
    grandTotal
  } = estimateTotals;

  // Built-in + Custom Toggleable Packs
  const builtInPacks: AccessoryPack[] = useMemo(() => {
    const protectionIds = compatibleAccessories
      .filter(
        a =>
          a.category === "Protection" ||
          a.name.includes("Mat") ||
          a.name.includes("Mud") ||
          a.name.includes("Cover")
      )
      .map(a => String(a.id));
    const techIds = compatibleAccessories
      .filter(a => a.category === "Electronics" || a.name.includes("Camera") || a.name.includes("Charg"))
      .map(a => String(a.id));
    const stylingIds = compatibleAccessories
      .filter(a => a.category === "Styling" || a.name.includes("Visor") || a.name.includes("Scuff"))
      .map(a => String(a.id));

    return [
      { id: "protection", name: "Protection Pack", accessoryIds: protectionIds, icon: "shield-outline", color: colors.primary },
      { id: "tech", name: "Tech Pack", accessoryIds: techIds, icon: "hardware-chip-outline", color: colors.info },
      { id: "styling", name: "Styling Pack", accessoryIds: stylingIds, icon: "sparkles-outline", color: colors.warning }
    ];
  }, [compatibleAccessories, colors.primary, colors.info, colors.warning]);

  const allPacks = useMemo(() => [...builtInPacks, ...customPacks], [builtInPacks, customPacks]);

  const isPackSelected = useCallback(
    (pack: AccessoryPack) => {
      const validIds = pack.accessoryIds.filter(id =>
        compatibleAccessories.some(a => String(a.id) === String(id))
      );
      if (validIds.length === 0) return false;
      return validIds.every(id => (selectedItems[id] || 0) > 0);
    },
    [compatibleAccessories, selectedItems]
  );

  // Tap pack once to select its accessories; tap active pack again to remove them!
  const togglePack = (pack: AccessoryPack) => {
    const validIds = pack.accessoryIds.filter(id =>
      compatibleAccessories.some(a => String(a.id) === String(id))
    );
    if (validIds.length === 0) {
      customAlert(
        "No Matching Parts",
        `No compatible accessories in ${pack.name} matched the selected vehicle.`,
        undefined,
        "info"
      );
      return;
    }

    const currentlyActive = isPackSelected(pack);
    setSelectedItems(prev => {
      const next: Record<string, number> = { ...prev };
      if (currentlyActive) {
        // Keep items that belong to another active pack
        const stillNeededByOtherPacks = new Set<string>();
        allPacks.forEach(other => {
          if (other.id !== pack.id && isPackSelected(other)) {
            other.accessoryIds.forEach(id => stillNeededByOtherPacks.add(String(id)));
          }
        });
        validIds.forEach(id => {
          if (!stillNeededByOtherPacks.has(String(id))) {
            delete next[String(id)];
          }
        });
      } else {
        validIds.forEach(id => {
          if (!next[String(id)]) next[String(id)] = 1;
        });
      }
      return next;
    });
  };

  const handleOpenAddPack = () => {
    setNewPackName("");
    setNewPackAccIds(Object.keys(selectedItems));
    setShowAddPackModal(true);
  };

  const handleTogglePackAccessory = (id: string) => {
    setNewPackAccIds(prev =>
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const handleSaveCustomPack = async () => {
    if (!newPackName.trim()) {
      customAlert("Pack Name Required", "Please enter a name for the custom accessory pack.", undefined, "warning");
      return;
    }
    if (newPackAccIds.length === 0) {
      customAlert("Select Accessories", "Please select at least one accessory to include in this pack.", undefined, "warning");
      return;
    }

    const pack: AccessoryPack = {
      id: `pack-${Date.now()}`,
      name: newPackName.trim(),
      accessoryIds: newPackAccIds,
      icon: "layers-outline",
      color: colors.primary,
      isCustom: true
    };
    const updated = await saveAccessoryPack(pack);
    setCustomPacks(updated);
    setShowAddPackModal(false);
    customAlert(
      "Pack Created",
      `"${pack.name}" (${pack.accessoryIds.length} items) is now ready in Quick Packs.`,
      undefined,
      "success"
    );
  };

  const handleDeleteCustomPack = (pack: AccessoryPack) => {
    showConfirm(
      "Delete Custom Pack?",
      `Remove "${pack.name}" from your Quick Packs?`,
      async () => {
        const updated = await deleteAccessoryPack(pack.id);
        setCustomPacks(updated);
        customAlert("Pack Removed", `"${pack.name}" has been deleted.`, undefined, "success");
      },
      undefined,
      "Delete Pack",
      true
    );
  };

  const openFinalizeBillModal = () => {
    if (!selectedVehicle || selectedList.length === 0) {
      customAlert("Quotation is Empty", "Please select at least one accessory before finalizing and billing.", undefined, "warning");
      return;
    }
    setBillRef(`BILL-${Date.now().toString().slice(-6)}`);
    setBillCustomerName(punchedCustomerName);
    setBillPhone(punchedPhone);
    setBillNotes(punchedNotes);
    setBillProofUrl("");
    setShowBillModal(true);
  };

  const handleConfirmFinalizeBill = async () => {
    if (!billCustomerName.trim() || !billPhone.trim()) {
      customAlert("Customer Details Required", "Please enter both Customer Name and Phone Number to finalize billing.", undefined, "warning");
      return;
    }
    if (!billProofUrl.trim()) {
      customAlert(
        "Bill Upload Required",
        "Please upload or attach the finalized bill copy before deducting stock.",
        undefined,
        "warning"
      );
      return;
    }
    if (!selectedVehicle || selectedList.length === 0) return;

    setIsBilling(true);
    try {
      const billedItems = selectedList.map(item => ({
        accessoryId: item.accessory.id,
        accessoryName: item.accessory.name,
        code: item.accessory.code,
        quantity: item.quantity
      }));

      const snapshotList = [...selectedList];
      const snapshotVehicle = selectedVehicle;
      const snapshotSub = partsSubtotal;
      const snapshotLab = labourSubtotal;
      const snapshotGst = gstTotal;
      const snapshotGrand = grandTotal;
      const cName = billCustomerName.trim();
      const cPhone = billPhone.trim();
      const refNo = billRef.trim() || `BILL-${Date.now().toString().slice(-6)}`;

      await finalizeAndBillOrder({
        billId: refNo,
        customerName: cName,
        phone: cPhone,
        notes: billNotes.trim(),
        vehicleId: snapshotVehicle.id,
        vehicleName: `${snapshotVehicle.model} ${snapshotVehicle.variant}`,
        items: billedItems,
        subtotal: snapshotSub + snapshotLab,
        gst: snapshotGst,
        total: snapshotGrand,
        discount,
        user,
        billProofUrl: billProofUrl.trim()
      });

      await refreshStockAndBills();
      setShowBillModal(false);
      setBillProofUrl("");
      setSelectedItems({});
      setDiscountAmount("0");

      customAlert(
        "Finalized & Billed",
        `Bill #${refNo} saved for ${cName}. ${billedItems.length} item(s) have been deducted from showroom stock.`,
        [
          {
            text: "Print Bill PDF",
            onPress: () => {
              printQuotation({
                customerName: cName,
                phone: cPhone,
                vehicle: snapshotVehicle,
                selectedAccessories: snapshotList.map(i => ({
                  ...i.accessory,
                  quantity: i.quantity,
                  selectedVariantLabel: i.selectedVariant?.color,
                  selectedVariantSku: i.selectedVariant?.sku
                })),
                subtotal: snapshotSub,
                labourTotal: snapshotLab,
                discountTotal: discount,
                gstTotal: snapshotGst,
                grandTotal: snapshotGrand,
                quoteId: refNo,
                dateString: new Date().toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                  year: "numeric"
                }),
                salesRepName: user?.name || "Dealership Consultant",
                branchName: "Autobahn Q1",
                notes: billNotes.trim() || "FINALIZED & BILLED — STOCK DEDUCTED",
                taxMode,
                cgstTotal,
                sgstTotal,
                igstTotal
              }).catch(() => {});
            }
          },
          { text: "Done", style: "cancel" }
        ],
        "success"
      );
    } catch {
      customAlert("Billing Error", "Unable to finalize and deduct stock right now. Please try again.", undefined, "error");
    } finally {
      setIsBilling(false);
    }
  };

  const handleRevertBillFromModal = (bill: CustomerEnquiry) => {
    showConfirm(
      "Revert Stock Deduction?",
      `Restore all stock quantities from bill #${bill.id} (${bill.customerName}) back into showroom inventory?`,
      async () => {
        await revertBilledOrderStock(bill, user);
        await refreshStockAndBills();
        customAlert("Stock Restored", `Stock for bill #${bill.id} has been reverted back into inventory.`, undefined, "success");
      },
      undefined,
      "Revert Stock",
      true
    );
  };

  const billedOrders = useMemo(
    () => enquiriesList.filter(e => e.status === "billed" || e.status === "reverted"),
    [enquiriesList]
  );
  const activeBilledCount = useMemo(
    () => billedOrders.filter(e => e.status === "billed").length,
    [billedOrders]
  );

  const handlePrint = async () => {
    if (!selectedVehicle || selectedList.length === 0) {
      customAlert("Quotation is Empty", "Please select at least one accessory before printing official quotation.", undefined, "warning");
      return;
    }
    try {
      await printQuotation({
        customerName: punchedCustomerName || "Valued Customer",
        phone: punchedPhone || "+91 (Showroom Enquiry)",
        email: punchedEmail || undefined,
        notes: punchedNotes || undefined,
        vehicle: selectedVehicle,
        selectedAccessories: selectedList.map(item => ({
          ...item.accessory,
          quantity: item.quantity,
          selectedVariantLabel: item.selectedVariant?.color,
          selectedVariantSku: item.selectedVariant?.sku
        })),
        subtotal: partsSubtotal,
        labourTotal: labourSubtotal,
        discountTotal: discount,
        gstTotal,
        grandTotal,
        quoteId: `EST-${Date.now().toString().slice(-6)}`,
        dateString: new Date().toLocaleDateString("en-IN", {
          day: "numeric",
          month: "short",
          year: "numeric"
        }),
        salesRepName: user?.name || "Dealership Consultant",
        branchName: "Autobahn Q1",
        taxMode,
        cgstTotal,
        sgstTotal,
        igstTotal
      });
    } catch (e) {
      customAlert("Print Service Notice", "Unable to launch print service directly on this device. Please check browser permissions.", undefined, "warning");
    }
  };

  const handleShareWhatsApp = () => {
    if (!selectedVehicle || selectedList.length === 0) {
      customAlert("Quotation is Empty", "Please select at least one accessory to share estimate via WhatsApp.", undefined, "warning");
      return;
    }
    try {
      const lines = [
        `*AUTOESTIMATOR - MAHINDRA ACCESSORIES ESTIMATE*`,
        ...(punchedCustomerName ? [`Customer: *${punchedCustomerName}*`] : []),
        `Vehicle: *${selectedVehicle?.model || "Mahindra Vehicle"} ${selectedVehicle?.variant || ""}* (${selectedVehicle?.year || 2026})`,
        `---------------------------------`,
        ...selectedList.map(
          item =>
            `• ${item.accessory.name} x${item.quantity}: ${formatINR(
              (item.accessory.price + item.accessory.install) * item.quantity
            )}`
        ),
        `---------------------------------`,
        `Parts Subtotal: ${formatINR(partsSubtotal)}`,
        `Fitment Charges: ${formatINR(labourSubtotal)}`,
        ...(discount > 0 ? [`Discount: -${formatINR(discount)}`] : []),
        ...(taxMode === "interstate"
          ? [`IGST (Interstate): ${formatINR(igstTotal)}`]
          : [`CGST: ${formatINR(cgstTotal)}`, `SGST: ${formatINR(sgstTotal)}`]),
        `*GRAND TOTAL: ${formatINR(grandTotal)}*`,
        `\nOfficial Genuine Accessories with 1-Year Warranty.`
      ];
      const message = lines.join("\n");
      const url = `https://wa.me/?text=${encodeURIComponent(message)}`;
      Linking.openURL(url).catch(() => {
        customAlert("WhatsApp Not Available", "Could not open WhatsApp on this device. Ensure WhatsApp is installed.", undefined, "warning");
      });
    } catch (e) {
      customAlert("Action Unavailable", "Could not initiate WhatsApp message.", undefined, "warning");
    }
  };

  const handleShareWithPhotos = async () => {
    if (!selectedVehicle || selectedList.length === 0) {
      customAlert("Quotation is Empty", "Please select at least one accessory to share with photos.", undefined, "warning");
      return;
    }
    try {
      const outcome = await shareQuotationWithPictures({
        customerName: punchedCustomerName || "Valued Customer",
        phone: punchedPhone || "+91 (Showroom Enquiry)",
        email: punchedEmail || undefined,
        notes: punchedNotes || undefined,
        vehicle: selectedVehicle,
        selectedAccessories: selectedList.map(item => ({
          ...item.accessory,
          quantity: item.quantity,
          selectedVariantLabel: item.selectedVariant?.color,
          selectedVariantSku: item.selectedVariant?.sku
        })),
        subtotal: partsSubtotal,
        labourTotal: labourSubtotal,
        discountTotal: discount,
        gstTotal,
        grandTotal,
        quoteId: `EST-${Date.now().toString().slice(-6)}`,
        dateString: new Date().toLocaleDateString("en-IN", {
          day: "numeric",
          month: "short",
          year: "numeric"
        }),
        salesRepName: user?.name || "Dealership Consultant",
        branchName: "Autobahn Q1",
        taxMode,
        cgstTotal,
        sgstTotal,
        igstTotal
      });
      if (outcome === "downloaded") {
        customAlert(
          "Quotation Downloaded",
          "Complete quotation with accessory photos has been downloaded so you can attach and send it to the customer.",
          undefined,
          "success"
        );
      }
    } catch {
      customAlert("Share Notice", "Unable to export quotation with photos on this device.", undefined, "warning");
    }
  };

  const handleSaveEnquiry = () => {
    if (!selectedVehicle || selectedList.length === 0) {
      customAlert("Quotation is Empty", "Please select at least one accessory before saving as customer enquiry.", undefined, "warning");
      return;
    }
    const accessoryIds = Object.keys(selectedItems).join(",");
    const quantitiesParam = Object.entries(selectedItems)
      .map(([id, qty]) => `${id}:${qty}`)
      .join(",");
    const variantsParam = Object.entries(selectedVariants)
      .filter(([id]) => Boolean(selectedItems[id]))
      .map(([id, sku]) => `${id}:${sku}`)
      .join(",");
    router.push({
      pathname: "/enquiry",
      params: {
        vehicle: String(selectedVehicleId),
        accessories: accessoryIds,
        quantities: quantitiesParam,
        discount: String(discount),
        taxMode,
        ...(gstOverride.trim() !== "" ? { gstRateOverride: gstOverride.trim() } : {}),
        ...(variantsParam ? { variants: variantsParam } : {}),
        ...(punchedCustomerName ? { customerName: punchedCustomerName } : {}),
        ...(punchedPhone ? { phone: punchedPhone } : {}),
        ...(punchedEmail ? { email: punchedEmail } : {}),
        ...(punchedNotes ? { notes: punchedNotes } : {}),
        ...(punchedVin ? { vinNumber: punchedVin } : {})
      }
    });
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <Navbar user={user} title="Accessories Estimator" showBack scrollY={scrollY} />

      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={[
          styles.scrollContainer,
          !isHeaderDesktop && { paddingTop: headerSpacer, paddingBottom: 108 },
          isDesktop && styles.desktopContainer
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.mainLayout, isDesktop && styles.desktopLayout]}>
          {/* Left Column: Vehicle & Accessories Selection */}
          <View style={[styles.leftColumn, isDesktop && styles.desktopLeftCol]}>
            {/* Step 1: Vehicle Selection */}
            <View style={[styles.sectionCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={styles.sectionHeader}>
                <View style={[styles.stepNum, { backgroundColor: colors.primary }]}>
                  <Text style={styles.stepNumText}>1</Text>
                </View>
                <View style={styles.stepHeaderCopy}>
                  <Text style={[styles.stepTitle, { color: colors.ink }]}>Choose Vehicle Model</Text>
                  <Text style={[styles.stepSub, { color: colors.muted }]}>
                    Pricing & fitment is automatically verified for compatible parts
                  </Text>
                </View>
              </View>

              {/* Vehicle Search */}
              <View style={[styles.searchBox, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}>
                <Ionicons name="search" size={16} color={colors.muted} />
                <TextInput
                  style={[styles.searchInput, { color: colors.ink }]}
                  placeholder="Filter models (e.g. Scorpio, Thar, 3XO)..."
                  placeholderTextColor={colors.muted}
                  value={vehicleSearch}
                  onChangeText={setVehicleSearch}
                />
              </View>

              {/* Vehicle Cards Grid */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.vehicleScroll}
              >
                {filteredVehicles.length === 0 ? (
                  <View style={{ paddingVertical: 16, paddingHorizontal: 12 }}>
                    <Text style={{ color: colors.muted, fontSize: 13 }}>
                      No vehicles in catalog yet. Add vehicles in the Super Admin Console to start generating estimates.
                    </Text>
                  </View>
                ) : (
                  filteredVehicles.map(v => {
                    const isSelected = String(selectedVehicleId) === String(v.id);
                    return (
                      <Pressable
                        key={String(v.id)}
                        style={[
                          styles.vehicleCard,
                          { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                          isSelected && {
                            borderColor: colors.primary,
                            backgroundColor: colors.softPrimary,
                            borderWidth: 2
                          }
                        ]}
                        onPress={() => {
                          setSelectedVehicleId(v.id);
                        }}
                      >
                      <View style={styles.vehicleCardTop}>
                        <Ionicons
                          name="car-sport"
                          size={20}
                          color={isSelected ? colors.primary : colors.muted}
                        />
                        {isSelected && (
                          <View style={[styles.checkedBadge, { backgroundColor: colors.primary }]}>
                            <Ionicons name="checkmark" size={12} color="#FFFFFF" />
                          </View>
                        )}
                      </View>
                      <Text
                        style={[
                          styles.vehicleModelName,
                          { color: isSelected ? colors.primary : colors.ink }
                        ]}
                        numberOfLines={1}
                      >
                        {v.model}
                      </Text>
                      <Text style={[styles.vehicleVariant, { color: colors.muted }]} numberOfLines={1}>
                        {v.variant}
                      </Text>
                      <View style={styles.tagRow}>
                        <View style={[styles.pillTag, { backgroundColor: colors.surface }]}>
                          <Text style={[styles.pillTagText, { color: colors.inkSecondary }]}>
                            {v.year}
                          </Text>
                        </View>
                        {v.fuel && (
                          <View style={[styles.pillTag, { backgroundColor: colors.surface }]}>
                            <Text style={[styles.pillTagText, { color: colors.inkSecondary }]}>
                              {v.fuel}
                            </Text>
                          </View>
                        )}
                      </View>
                    </Pressable>
                  );
                }))}
              </ScrollView>
            </View>

            {/* Step 2: Accessory Catalog */}
            <View style={[styles.sectionCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={styles.sectionHeader}>
                <View style={[styles.stepNum, { backgroundColor: colors.primary }]}>
                  <Text style={styles.stepNumText}>2</Text>
                </View>
                <View style={styles.stepHeaderCopy}>
                  <View style={styles.stepTitleRow}>
                    <Text style={[styles.stepTitle, { color: colors.ink }]}>Select Genuine Accessories</Text>
                    <View style={[styles.countBadge, { backgroundColor: colors.primaryLight }]}>
                      <Text style={[styles.countBadgeText, { color: colors.primary }]}>
                        {Object.keys(selectedItems).length} Selected
                      </Text>
                    </View>
                  </View>
                  <Text style={[styles.stepSub, { color: colors.muted }]}>
                    Compatible accessories for {selectedVehicle?.model} {selectedVehicle?.variant}
                  </Text>
                </View>
              </View>

              {/* Quick Preset & Custom Toggleable Packs */}
              <View style={styles.presetSection}>
                <View style={styles.presetHeaderRow}>
                  <Text style={[styles.presetLabel, { color: colors.muted }]}>
                    Quick Packs (Tap to add, tap again to remove):
                  </Text>
                  <Pressable
                    style={({ pressed }) => [
                      styles.addPackBtn,
                      { backgroundColor: colors.softPrimary, borderColor: colors.primary },
                      pressed && { opacity: 0.85 }
                    ]}
                    onPress={handleOpenAddPack}
                  >
                    <Ionicons name="add-circle-outline" size={14} color={colors.primary} />
                    <Text style={[styles.addPackBtnText, { color: colors.primary }]}>Add Pack</Text>
                  </Pressable>
                </View>

                <View style={styles.presetRow}>
                  {allPacks.map(pack => {
                    const active = isPackSelected(pack);
                    return (
                      <View key={pack.id} style={styles.packChipWrap}>
                        <Pressable
                          style={({ pressed }) => [
                            styles.presetBtn,
                            {
                              backgroundColor: active ? colors.softPrimary : colors.surfaceSubtle,
                              borderColor: active ? colors.primary : colors.border
                            },
                            active && { borderWidth: 1.5 },
                            pressed && { opacity: 0.85 }
                          ]}
                          onPress={() => togglePack(pack)}
                        >
                          <Ionicons
                            name={(active ? "checkmark-circle" : (pack.icon as any) || "layers-outline") as any}
                            size={14}
                            color={active ? colors.primary : pack.color || colors.primary}
                          />
                          <Text
                            style={[
                              styles.presetBtnText,
                              { color: active ? colors.primary : colors.ink }
                            ]}
                          >
                            {pack.name}
                          </Text>
                          {pack.isCustom && (
                            <Pressable
                              onPress={() => handleDeleteCustomPack(pack)}
                              hitSlop={8}
                              style={styles.packDeleteHit}
                            >
                              <Ionicons name="close-circle" size={14} color={colors.muted} />
                            </Pressable>
                          )}
                        </Pressable>
                      </View>
                    );
                  })}
                </View>
              </View>

              {/* Search & Category Filter */}
              <View style={styles.filterArea}>
                <View style={[styles.searchBox, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}>
                  <Ionicons name="search" size={16} color={colors.muted} />
                  <TextInput
                    style={[styles.searchInput, { color: colors.ink }]}
                    placeholder="Search accessories or SKU..."
                    placeholderTextColor={colors.muted}
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                  />
                  {searchQuery.length > 0 && (
                    <Pressable onPress={() => setSearchQuery("")}>
                      <Ionicons name="close-circle" size={16} color={colors.muted} />
                    </Pressable>
                  )}
                </View>

                {/* Categories Tab Bar */}
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.categoryScroll}
                >
                  {categories.map(cat => {
                    const isActive = activeCategory === cat;
                    return (
                      <Pressable
                        key={cat}
                        style={[
                          styles.categoryTab,
                          { borderColor: colors.border, backgroundColor: colors.surfaceSubtle },
                          isActive && {
                            backgroundColor: colors.primary,
                            borderColor: colors.primary
                          }
                        ]}
                        onPress={() => setActiveCategory(cat)}
                      >
                        <Text
                          style={[
                            styles.categoryTabText,
                            { color: isActive ? "#FFFFFF" : colors.inkSecondary }
                          ]}
                        >
                          {cat === "all" ? "All Categories" : cat}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>

              {/* Accessories Cards List */}
              <View style={styles.accessoryGrid}>
                {filteredAccessories.length === 0 ? (
                  <View style={[styles.emptyBox, { backgroundColor: colors.surfaceSubtle }]}>
                    <Ionicons name="cube-outline" size={32} color={colors.muted} />
                    <Text style={[styles.emptyText, { color: colors.muted }]}>
                      No accessories found matching your filter.
                    </Text>
                  </View>
                ) : (
                  filteredAccessories.map(item => {
                    const quantity = selectedItems[String(item.id)] || 0;
                    const isSelected = quantity > 0;
                    const activeVariant =
                      item.variants?.find(v => v.sku === selectedVariants[String(item.id)]) ||
                      item.variants?.[0];
                    const itemPrice = activeVariant ? Number(activeVariant.price) || item.price : item.price;
                    const totalLinePrice = (itemPrice + item.install) * (quantity || 1);

                    return (
                      <View
                        key={String(item.id)}
                        style={[
                          styles.accCard,
                          { backgroundColor: colors.surface, borderColor: colors.border },
                          isSelected && {
                            borderColor: colors.primary,
                            backgroundColor: colors.softPrimary
                          }
                        ]}
                      >
                        <View style={styles.accCardMain}>
                          <View style={styles.accCardTopRow}>
                            <Pressable
                              onPress={() => item.imageUrl && setPreviewAccessory(item)}
                              style={[
                                styles.accThumbWrap,
                                { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }
                              ]}
                            >
                              {item.imageUrl ? (
                                <Image source={{ uri: item.imageUrl }} style={styles.accThumbImg} />
                              ) : (
                                <Ionicons name="image-outline" size={20} color={colors.muted} />
                              )}
                            </Pressable>
                            <View style={{ flex: 1 }}>
                              <View style={styles.accBadgeRow}>
                                <View style={[styles.categoryBadge, { backgroundColor: colors.surfaceSubtle }]}>
                                  <Text style={[styles.categoryBadgeText, { color: colors.inkSecondary }]}>
                                    {item.category}
                                  </Text>
                                </View>
                                <Text style={[styles.skuText, { color: colors.muted }]} numberOfLines={1}>
                                  {activeVariant ? activeVariant.sku : item.code}
                                </Text>
                                {stockTotals[String(item.id)] !== undefined && (
                                  <View
                                    style={[
                                      styles.stockCountChip,
                                      {
                                        backgroundColor:
                                          stockTotals[String(item.id)] <= 0
                                            ? colors.primaryLight
                                            : stockTotals[String(item.id)] <= 3
                                            ? colors.warningLight
                                            : colors.successLight
                                      }
                                    ]}
                                  >
                                    <Text
                                      style={[
                                        styles.stockCountChipText,
                                        {
                                          color:
                                            stockTotals[String(item.id)] <= 0
                                              ? colors.primary
                                              : stockTotals[String(item.id)] <= 3
                                              ? colors.warning
                                              : colors.success
                                        }
                                      ]}
                                    >
                                      {stockTotals[String(item.id)] <= 0
                                        ? "Out of stock"
                                        : `${stockTotals[String(item.id)]} in stock`}
                                    </Text>
                                  </View>
                                )}
                              </View>

                              <Text style={[styles.accName, { color: colors.ink }]}>
                                {item.name}
                                {activeVariant ? ` (${activeVariant.color})` : ''}
                              </Text>
                              {item.description && (
                                <Text style={[styles.accDesc, { color: colors.muted }]} numberOfLines={2}>
                                  {item.description}
                                </Text>
                              )}
                            </View>
                          </View>

                          {item.variants && item.variants.length > 0 && (
                            <View style={styles.variantContainer}>
                              <Text style={[styles.variantHeader, { color: colors.muted }]}>
                                Color Shade: {activeVariant ? activeVariant.color : ''}
                              </Text>
                              <ScrollView
                                horizontal
                                showsHorizontalScrollIndicator={false}
                                contentContainerStyle={styles.variantScroll}
                              >
                                {item.variants.map((v) => {
                                  const isChosen =
                                    (selectedVariants[String(item.id)] || item.variants![0].sku) === v.sku;
                                  return (
                                    <Pressable
                                      key={v.sku}
                                      onPress={() => {
                                        setSelectedVariants((prev) => ({
                                          ...prev,
                                          [String(item.id)]: v.sku,
                                        }));
                                      }}
                                      style={[
                                        styles.variantChip,
                                        {
                                          backgroundColor: isChosen
                                            ? colors.softPrimary
                                            : colors.surfaceSubtle,
                                          borderColor: isChosen ? colors.primary : colors.border,
                                        },
                                      ]}
                                    >
                                      <View
                                        style={[
                                          styles.variantColorDot,
                                          { backgroundColor: v.colorCode || '#333' },
                                        ]}
                                      />
                                      <Text
                                        style={[
                                          styles.variantChipText,
                                          {
                                            color: isChosen ? colors.primary : colors.inkSecondary,
                                          },
                                          isChosen && { fontWeight: '700' },
                                        ]}
                                      >
                                        {v.color} ({formatINR(v.price)})
                                      </Text>
                                    </Pressable>
                                  );
                                })}
                              </ScrollView>
                            </View>
                          )}

                          <View style={styles.priceBreakdownRow}>
                            <Text style={[styles.partPrice, { color: colors.muted }]}>
                              Part: {formatINR(itemPrice)}
                            </Text>
                            <Text style={[styles.installPrice, { color: colors.muted }]}>
                              Fitment: {item.install > 0 ? formatINR(item.install) : "Free"}
                            </Text>
                            <Text style={[styles.gstTag, { color: colors.muted }]}>GST {item.gst}%</Text>
                          </View>
                        </View>

                        {/* Action: Quantity Stepper or Add Button */}
                        <View style={styles.accCardRight}>
                          <Text style={[styles.accPriceHighlight, { color: colors.primary }]}>
                            {formatINR(totalLinePrice)}
                          </Text>

                          {isSelected ? (
                            <View style={[styles.stepperWrap, { borderColor: colors.primary }]}>
                              <Pressable
                                style={styles.stepperBtn}
                                onPress={() => updateQuantity(item.id, -1)}
                              >
                                <Ionicons name="remove" size={16} color={colors.primary} />
                              </Pressable>
                              <Text style={[styles.stepperQty, { color: colors.ink }]}>
                                {quantity}
                              </Text>
                              <Pressable
                                style={styles.stepperBtn}
                                onPress={() => updateQuantity(item.id, 1)}
                              >
                                <Ionicons name="add" size={16} color={colors.primary} />
                              </Pressable>
                            </View>
                          ) : (
                            <Pressable
                              style={({ pressed }) => [
                                styles.addBtn,
                                { backgroundColor: colors.primary },
                                pressed && { opacity: 0.85 }
                              ]}
                              onPress={() => toggleItem(item.id)}
                            >
                              <Ionicons name="add" size={16} color="#FFFFFF" />
                              <Text style={styles.addBtnText}>Add</Text>
                            </Pressable>
                          )}
                        </View>
                      </View>
                    );
                  })
                )}
              </View>
            </View>
          </View>

          {/* Right Column: Live Quotation Summary */}
          <View style={[styles.rightColumn, isDesktop && styles.desktopRightCol]}>
            <View
              style={[
                styles.summaryCard,
                { backgroundColor: colors.surface, borderColor: colors.border }
              ]}
            >
              <View style={styles.summaryHeader}>
                <Ionicons name="receipt-outline" size={20} color={colors.primary} />
                <Text style={[styles.summaryTitle, { color: colors.ink }]}>Estimate Summary</Text>
              </View>

              {/* Selected Vehicle Info */}
              <View style={[styles.vehicleSummaryBox, { backgroundColor: colors.surfaceSubtle }]}>
                <Ionicons name="car-sport" size={18} color={colors.primary} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.vehicleSummaryName, { color: colors.ink }]}>
                    {selectedVehicle?.model}
                  </Text>
                  <Text style={[styles.vehicleSummaryVariant, { color: colors.muted }]}>
                    {selectedVehicle?.variant} • {selectedVehicle?.year}
                  </Text>
                </View>
              </View>

              {/* Selected Accessories Items List */}
              <View style={styles.selectedHeaderRow}>
                <Text style={[styles.selectedHeading, { color: colors.muted }]}>
                  SELECTED ITEMS ({selectedList.length})
                </Text>
                {selectedList.length > 3 && (
                  <Text style={[styles.scrollHintText, { color: colors.muted }]}>
                    ↕ Scroll to view all
                  </Text>
                )}
              </View>

              {selectedList.length === 0 ? (
                <View style={[styles.emptySelectedBox, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, borderWidth: 1 }]}>
                  <Ionicons name="cart-outline" size={24} color={colors.muted} style={{ marginBottom: 6 }} />
                  <Text style={[styles.emptySelectedText, { color: colors.muted }]}>
                    No accessories selected yet. Choose items from the catalog to build this quotation.
                  </Text>
                </View>
              ) : (
                <View style={[styles.selectedListWrapper, { borderColor: colors.border, backgroundColor: colors.surfaceSubtle }]}>
                  <ScrollView
                    style={styles.selectedItemsScrollView}
                    contentContainerStyle={styles.selectedItemsScrollContent}
                    nestedScrollEnabled={true}
                    showsVerticalScrollIndicator={true}
                  >
                    {selectedList.map((item, idx) => (
                      <View
                        key={item.accessory.id}
                        style={[
                          styles.selectedRow,
                          idx < selectedList.length - 1 && { borderBottomColor: colors.border, borderBottomWidth: 1 }
                        ]}
                      >
                        <View style={{ flex: 1, paddingRight: 8 }}>
                          <Text style={[styles.selectedItemName, { color: colors.ink }]} numberOfLines={1}>
                            {item.accessory.name}
                          </Text>
                          <Text style={[styles.selectedItemQty, { color: colors.muted }]}>
                            Qty: {item.quantity} • @ {formatINR(item.accessory.price + item.accessory.install)}
                          </Text>
                        </View>
                        <Text style={[styles.selectedItemPrice, { color: colors.ink }]}>
                          {formatINR(
                            (item.accessory.price + item.accessory.install) * item.quantity
                          )}
                        </Text>
                        <Pressable
                          onPress={() => updateQuantity(item.accessory.id, -item.quantity)}
                          style={styles.removeItemBtn}
                          hitSlop={8}
                          accessibilityLabel={`Remove ${item.accessory.name}`}
                        >
                          <Ionicons name="trash-outline" size={16} color="#DC2626" />
                        </Pressable>
                      </View>
                    ))}
                  </ScrollView>
                </View>
              )}

              {/* Calculations Box */}
              <View style={[styles.calcBox, { borderTopColor: colors.border }]}>
                <View style={styles.calcRow}>
                  <Text style={[styles.calcLabel, { color: colors.muted }]}>Parts Subtotal</Text>
                  <Text style={[styles.calcValue, { color: colors.ink }]}>
                    {formatINR(partsSubtotal)}
                  </Text>
                </View>
                <View style={styles.calcRow}>
                  <Text style={[styles.calcLabel, { color: colors.muted }]}>Labour & Fitment</Text>
                  <Text style={[styles.calcValue, { color: colors.ink }]}>
                    {formatINR(labourSubtotal)}
                  </Text>
                </View>
                {/* GST Mode (CGST+SGST vs IGST) & Optional Override */}
                <View style={{ marginVertical: 6, gap: 6 }}>
                  <View style={{ flexDirection: "row", gap: 6 }}>
                    <Pressable
                      onPress={() => setTaxMode("intrastate")}
                      style={[
                        styles.taxModePill,
                        { borderColor: colors.border, backgroundColor: colors.surfaceSubtle },
                        taxMode === "intrastate" && { borderColor: colors.primary, backgroundColor: colors.softPrimary }
                      ]}
                    >
                      <Text style={[styles.taxModePillText, { color: taxMode === "intrastate" ? colors.primary : colors.muted }]}>
                        CGST + SGST
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => setTaxMode("interstate")}
                      style={[
                        styles.taxModePill,
                        { borderColor: colors.border, backgroundColor: colors.surfaceSubtle },
                        taxMode === "interstate" && { borderColor: colors.primary, backgroundColor: colors.softPrimary }
                      ]}
                    >
                      <Text style={[styles.taxModePillText, { color: taxMode === "interstate" ? colors.primary : colors.muted }]}>
                        IGST (Interstate)
                      </Text>
                    </Pressable>
                  </View>

                  <View style={styles.discountRow}>
                    <Text style={[styles.calcLabel, { color: colors.muted }]}>Bill GST % (blank = item %)</Text>
                    <TextInput
                      style={[
                        styles.discountInput,
                        { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }
                      ]}
                      keyboardType="numeric"
                      value={gstOverride}
                      onChangeText={v => setGstOverride(v.replace(/[^0-9.]/g, ""))}
                      placeholder="Auto"
                      placeholderTextColor={colors.muted}
                    />
                  </View>
                </View>

                {taxMode === "interstate" ? (
                  <View style={styles.calcRow}>
                    <Text style={[styles.calcLabel, { color: colors.muted }]}>IGST (Interstate)</Text>
                    <Text style={[styles.calcValue, { color: colors.ink }]}>
                      {formatINR(igstTotal)}
                    </Text>
                  </View>
                ) : (
                  <>
                    <View style={styles.calcRow}>
                      <Text style={[styles.calcLabel, { color: colors.muted }]}>CGST (Intrastate)</Text>
                      <Text style={[styles.calcValue, { color: colors.ink }]}>
                        {formatINR(cgstTotal)}
                      </Text>
                    </View>
                    <View style={styles.calcRow}>
                      <Text style={[styles.calcLabel, { color: colors.muted }]}>SGST (Intrastate)</Text>
                      <Text style={[styles.calcValue, { color: colors.ink }]}>
                        {formatINR(sgstTotal)}
                      </Text>
                    </View>
                  </>
                )}

                {/* Special Dealer Discount Input */}
                <View style={styles.discountRow}>
                  <Text style={[styles.calcLabel, { color: colors.muted }]}>Dealer Discount (₹)</Text>
                  <TextInput
                    style={[
                      styles.discountInput,
                      { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }
                    ]}
                    keyboardType="numeric"
                    value={discountAmount}
                    onChangeText={setDiscountAmount}
                    placeholder="0"
                    placeholderTextColor={colors.muted}
                  />
                </View>

                {/* Grand Total */}
                <View style={[styles.grandTotalRow, { borderTopColor: colors.border }]}>
                  <View>
                    <Text style={[styles.grandTotalLabel, { color: colors.ink }]}>Grand Total</Text>
                    <Text style={[styles.grandTotalSub, { color: colors.muted }]}>
                      {taxMode === "interstate" ? "Inclusive of IGST" : "Inclusive of CGST + SGST"}
                    </Text>
                  </View>
                  <Text style={[styles.grandTotalValue, { color: colors.primary }]}>
                    {formatINR(grandTotal)}
                  </Text>
                </View>
              </View>

              {/* High-Impact Actions */}
              <View style={styles.actionButtonsCol}>
                <Pressable
                  style={({ pressed }) => [
                    styles.primaryBillBtn,
                    { backgroundColor: "#059669" },
                    selectedList.length === 0 && { opacity: 0.5 },
                    pressed && { opacity: 0.9 }
                  ]}
                  onPress={openFinalizeBillModal}
                  disabled={selectedList.length === 0}
                >
                  <Ionicons name="checkmark-done-circle-outline" size={19} color="#FFFFFF" />
                  <Text style={styles.primarySaveBtnText}>Finalize & Bill (Deduct Stock)</Text>
                </Pressable>

                <Pressable
                  style={({ pressed }) => [
                    styles.primarySaveBtn,
                    { backgroundColor: colors.primary },
                    selectedList.length === 0 && { opacity: 0.5 },
                    pressed && { opacity: 0.9 }
                  ]}
                  onPress={handleSaveEnquiry}
                  disabled={selectedList.length === 0}
                >
                  <Ionicons name="person-add-outline" size={18} color="#FFFFFF" />
                  <Text style={styles.primarySaveBtnText}>Save as Customer Enquiry</Text>
                </Pressable>

                <View style={styles.secondaryActionsRow}>
                  <Pressable
                    style={({ pressed }) => [
                      styles.secondaryBtn,
                      { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                      pressed && { opacity: 0.7 }
                    ]}
                    onPress={handlePrint}
                    disabled={selectedList.length === 0}
                  >
                    <Ionicons name="print-outline" size={16} color={colors.ink} />
                    <Text style={[styles.secondaryBtnText, { color: colors.ink }]}>Print PDF</Text>
                  </Pressable>

                  <Pressable
                    style={({ pressed }) => [
                      styles.secondaryBtn,
                      { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                      pressed && { opacity: 0.7 }
                    ]}
                    onPress={handleShareWhatsApp}
                    disabled={selectedList.length === 0}
                  >
                    <Ionicons name="logo-whatsapp" size={16} color="#059669" />
                    <Text style={[styles.secondaryBtnText, { color: "#059669" }]}>WhatsApp</Text>
                  </Pressable>

                  <Pressable
                    style={({ pressed }) => [
                      styles.secondaryBtn,
                      { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                      pressed && { opacity: 0.7 }
                    ]}
                    onPress={handleShareWithPhotos}
                    disabled={selectedList.length === 0}
                  >
                    <Ionicons name="share-social-outline" size={16} color={colors.primary} />
                    <Text style={[styles.secondaryBtnText, { color: colors.primary }]}>Share + Photos</Text>
                  </Pressable>
                </View>

                {canRevertStock && (
                  <Pressable
                    style={({ pressed }) => [
                      styles.revertManageBtn,
                      { backgroundColor: colors.warningLight, borderColor: colors.warning },
                      pressed && { opacity: 0.8 }
                    ]}
                    onPress={() => {
                      refreshStockAndBills();
                      setShowBilledListModal(true);
                    }}
                  >
                    <Ionicons name="refresh-circle-outline" size={17} color={colors.warning} />
                    <Text style={[styles.revertManageBtnText, { color: colors.warning }]}>
                      Billed Orders & Revert Stock ({activeBilledCount})
                    </Text>
                  </Pressable>
                )}

                {selectedList.length > 0 && (
                  <Pressable
                    style={styles.clearBtn}
                    onPress={() => setSelectedItems({})}
                  >
                    <Text style={[styles.clearBtnText, { color: colors.muted }]}>
                      Clear Selected Items
                    </Text>
                  </Pressable>
                )}
              </View>
            </View>
          </View>
        </View>
      </Animated.ScrollView>

      {/* Modal 1: Add Custom Pack */}
      <Modal visible={showAddPackModal} transparent statusBarTranslucent animationType="fade" onRequestClose={() => setShowAddPackModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.modalHeaderRow}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Ionicons name="layers" size={20} color={colors.primary} />
                <Text style={[styles.modalTitle, { color: colors.ink }]}>Create Custom Pack</Text>
              </View>
              <Pressable onPress={() => setShowAddPackModal(false)} hitSlop={8}>
                <Ionicons name="close" size={22} color={colors.muted} />
              </Pressable>
            </View>

            <Text style={[styles.modalLabel, { color: colors.muted }]}>PACK NAME *</Text>
            <TextInput
              style={[styles.modalInput, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
              placeholder="e.g. Monsoon Essentials Pack"
              placeholderTextColor={colors.muted}
              value={newPackName}
              onChangeText={setNewPackName}
            />

            <Text style={[styles.modalLabel, { color: colors.muted, marginTop: 12 }]}>
              SELECT ACCESSORIES ({newPackAccIds.length} CHOSEN)
            </Text>
            <ScrollView style={styles.modalListScroll} nestedScrollEnabled>
              {compatibleAccessories.map(acc => {
                const chosen = newPackAccIds.includes(String(acc.id));
                return (
                  <Pressable
                    key={String(acc.id)}
                    style={[
                      styles.modalListRow,
                      { borderColor: colors.border, backgroundColor: chosen ? colors.softPrimary : colors.surfaceSubtle },
                      chosen && { borderColor: colors.primary }
                    ]}
                    onPress={() => handleTogglePackAccessory(String(acc.id))}
                  >
                    <Ionicons
                      name={chosen ? "checkbox" : "square-outline"}
                      size={18}
                      color={chosen ? colors.primary : colors.muted}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.modalItemTitle, { color: colors.ink }]} numberOfLines={1}>{acc.name}</Text>
                      <Text style={[styles.modalItemSub, { color: colors.muted }]}>
                        {acc.code} • {formatINR(acc.price)}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>

            <View style={styles.modalBtnRow}>
              <Pressable
                style={[styles.modalCancelBtn, { borderColor: colors.border, backgroundColor: colors.surfaceSubtle }]}
                onPress={() => setShowAddPackModal(false)}
              >
                <Text style={[styles.modalCancelText, { color: colors.ink }]}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[styles.modalSaveBtn, { backgroundColor: colors.primary }]}
                onPress={handleSaveCustomPack}
              >
                <Text style={styles.modalSaveText}>Save Pack</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal 2: Finalize & Bill (Deduct Stock) */}
      <Modal visible={showBillModal} transparent statusBarTranslucent animationType="fade" onRequestClose={() => setShowBillModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.modalHeaderRow}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Ionicons name="checkmark-done-circle" size={22} color="#059669" />
                <Text style={[styles.modalTitle, { color: colors.ink }]}>Finalize & Bill Order</Text>
              </View>
              <Pressable onPress={() => setShowBillModal(false)} hitSlop={8}>
                <Ionicons name="close" size={22} color={colors.muted} />
              </Pressable>
            </View>

            <Text style={[styles.modalSubNote, { color: colors.muted }]}>
              Confirming billing will immediately deduct the selected quantities from warehouse stock. Managers can revert this later if needed.
            </Text>

            <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}>
              <Text style={[styles.modalLabel, { color: colors.muted }]}>CUSTOMER NAME *</Text>
              <TextInput
                style={[styles.modalInput, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                placeholder="e.g. Suresh Nair"
                placeholderTextColor={colors.muted}
                value={billCustomerName}
                onChangeText={setBillCustomerName}
              />

              <Text style={[styles.modalLabel, { color: colors.muted, marginTop: 10 }]}>PHONE NUMBER *</Text>
              <TextInput
                style={[styles.modalInput, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                placeholder="e.g. +91 98470 12345"
                placeholderTextColor={colors.muted}
                keyboardType="phone-pad"
                value={billPhone}
                onChangeText={setBillPhone}
              />

              <Text style={[styles.modalLabel, { color: colors.muted, marginTop: 10 }]}>INVOICE / JOB CARD REF</Text>
              <TextInput
                style={[styles.modalInput, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                value={billRef}
                onChangeText={setBillRef}
              />

              <Text style={[styles.modalLabel, { color: colors.muted, marginTop: 10 }]}>REMARKS (OPTIONAL)</Text>
              <TextInput
                style={[styles.modalInput, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                placeholder="Delivery fitment bay, technician name..."
                placeholderTextColor={colors.muted}
                value={billNotes}
                onChangeText={setBillNotes}
              />

              <Text style={[styles.modalLabel, { color: colors.muted, marginTop: 12 }]}>
                UPLOAD FINAL BILL COPY * (REQUIRED TO DEDUCT STOCK)
              </Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flexWrap: "wrap", marginTop: 4 }}>
                {billProofUrl ? (
                  <Image source={{ uri: billProofUrl }} style={styles.billProofThumb} />
                ) : null}
                <Pressable
                  style={[styles.billUploadBtn, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}
                  onPress={async () => {
                    const picked = await pickAccessoryImage();
                    if (picked) setBillProofUrl(picked);
                  }}
                >
                  <Ionicons name="cloud-upload-outline" size={16} color="#059669" />
                  <Text style={[styles.billUploadBtnText, { color: "#059669" }]}>
                    {billProofUrl ? "Change Bill Copy" : "Upload Bill Photo / Scan"}
                  </Text>
                </Pressable>
                {billProofUrl ? (
                  <Pressable
                    style={[styles.billUploadBtn, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}
                    onPress={() => setBillProofUrl("")}
                  >
                    <Ionicons name="trash-outline" size={15} color="#DC2626" />
                    <Text style={[styles.billUploadBtnText, { color: "#DC2626" }]}>Remove</Text>
                  </Pressable>
                ) : null}
              </View>

              <Text style={[styles.modalLabel, { color: colors.muted, marginTop: 14 }]}>
                STOCK DEDUCTION SUMMARY ({selectedList.length} ITEMS)
              </Text>
              <View style={[styles.stockImpactBox, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}>
                {selectedList.map(item => {
                  const currentStock = stockTotals[String(item.accessory.id)];
                  const afterStock = currentStock !== undefined ? currentStock - item.quantity : null;
                  return (
                    <View key={String(item.accessory.id)} style={[styles.stockImpactRow, { borderBottomColor: colors.border }]}>
                      <Text style={[styles.stockImpactName, { color: colors.ink }]} numberOfLines={1}>
                        {item.accessory.name} (×{item.quantity})
                      </Text>
                      <Text
                        style={[
                          styles.stockImpactDelta,
                          { color: afterStock !== null && afterStock < 0 ? colors.warning : "#DC2626" }
                        ]}
                      >
                        {currentStock !== undefined ? `${currentStock} → ${afterStock}` : `-${item.quantity}`}
                      </Text>
                    </View>
                  );
                })}
                <View style={styles.stockImpactTotalRow}>
                  <Text style={[styles.modalItemTitle, { color: colors.ink }]}>Billed Grand Total</Text>
                  <Text style={[styles.modalItemTitle, { color: "#059669" }]}>{formatINR(grandTotal)}</Text>
                </View>
              </View>
            </ScrollView>

            <View style={styles.modalBtnRow}>
              <Pressable
                style={[styles.modalCancelBtn, { borderColor: colors.border, backgroundColor: colors.surfaceSubtle }]}
                onPress={() => setShowBillModal(false)}
              >
                <Text style={[styles.modalCancelText, { color: colors.ink }]}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[styles.modalSaveBtn, { backgroundColor: "#059669" }, isBilling && { opacity: 0.7 }]}
                onPress={handleConfirmFinalizeBill}
                disabled={isBilling}
              >
                <Text style={styles.modalSaveText}>
                  {isBilling ? "Billing..." : "Confirm & Deduct Stock"}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal 3: Manager Billed Orders & Revert Stock */}
      <Modal visible={showBilledListModal} transparent statusBarTranslucent animationType="fade" onRequestClose={() => setShowBilledListModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.modalHeaderRow}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Ionicons name="refresh-circle" size={22} color={colors.warning} />
                <Text style={[styles.modalTitle, { color: colors.ink }]}>Billed Orders & Stock Revert</Text>
              </View>
              <Pressable onPress={() => setShowBilledListModal(false)} hitSlop={8}>
                <Ionicons name="close" size={22} color={colors.muted} />
              </Pressable>
            </View>

            <ScrollView style={styles.modalListScroll} nestedScrollEnabled>
              {billedOrders.length === 0 ? (
                <View style={{ padding: 24, alignItems: "center" }}>
                  <Ionicons name="receipt-outline" size={32} color={colors.muted} />
                  <Text style={{ color: colors.muted, fontSize: 13, marginTop: 8, textAlign: "center" }}>
                    No finalized & billed orders yet.
                  </Text>
                </View>
              ) : (
                billedOrders.map(bill => {
                  const isReverted = bill.status === "reverted";
                  return (
                    <View
                      key={bill.id}
                      style={[
                        styles.billedOrderCard,
                        { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }
                      ]}
                    >
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                          <Text style={[styles.modalItemTitle, { color: colors.ink }]} numberOfLines={1}>
                            {bill.customerName}
                          </Text>
                          <View
                            style={{
                              paddingHorizontal: 6,
                              paddingVertical: 2,
                              borderRadius: 5,
                              backgroundColor: isReverted ? colors.warningLight : colors.successLight
                            }}
                          >
                            <Text
                              style={{
                                fontSize: 9.5,
                                fontWeight: "800",
                                color: isReverted ? colors.warning : colors.success
                              }}
                            >
                              {isReverted ? "REVERTED" : "BILLED"}
                            </Text>
                          </View>
                        </View>
                        <Text style={[styles.modalItemSub, { color: colors.muted }]}>
                          #{bill.id} • {bill.vehicleName || "Vehicle"} • {formatINR(bill.total)}
                        </Text>
                      </View>

                      {!isReverted && (
                        <Pressable
                          style={[styles.revertInlineBtn, { backgroundColor: colors.warning }]}
                          onPress={() => handleRevertBillFromModal(bill)}
                        >
                          <Ionicons name="refresh" size={14} color="#FFFFFF" />
                          <Text style={styles.revertInlineBtnText}>Revert</Text>
                        </Pressable>
                      )}
                    </View>
                  );
                })
              )}
            </ScrollView>

            <View style={styles.modalBtnRow}>
              <Pressable
                style={[styles.modalSaveBtn, { backgroundColor: colors.primary, flex: 1 }]}
                onPress={() => setShowBilledListModal(false)}
              >
                <Text style={styles.modalSaveText}>Close</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <BottomBar user={user} />

      {/* Accessory Photo Preview Modal */}
      <Modal
        visible={Boolean(previewAccessory)}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewAccessory(null)}
      >
        <View style={styles.photoModalBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setPreviewAccessory(null)} />
          {previewAccessory ? (
            <View style={[styles.photoModalCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={styles.photoModalHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.photoModalTitle, { color: colors.ink }]} numberOfLines={1}>
                    {previewAccessory.name}
                  </Text>
                  <Text style={[styles.photoModalSub, { color: colors.muted }]}>
                    {previewAccessory.category} • {previewAccessory.code} • {formatINR(previewAccessory.price)}
                  </Text>
                </View>
                <Pressable
                  onPress={() => setPreviewAccessory(null)}
                  style={[styles.photoModalClose, { backgroundColor: colors.surfaceSubtle }]}
                >
                  <Ionicons name="close" size={18} color={colors.ink} />
                </Pressable>
              </View>
              {previewAccessory.imageUrl ? (
                <Image
                  source={{ uri: previewAccessory.imageUrl }}
                  style={styles.photoModalImage}
                  resizeMode="contain"
                />
              ) : null}
              {previewAccessory.description ? (
                <Text style={[styles.photoModalDesc, { color: colors.inkSecondary }]}>
                  {previewAccessory.description}
                </Text>
              ) : null}
            </View>
          ) : null}
        </View>
      </Modal>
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
    maxWidth: 1280,
    width: "100%",
    alignSelf: "center",
    padding: 24,
    paddingBottom: 60
  },
  mainLayout: {
    flexDirection: "column",
    gap: 20
  },
  desktopLayout: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 24
  },
  leftColumn: {
    flex: 1,
    gap: 20
  },
  desktopLeftCol: {
    flex: 2
  },
  rightColumn: {
    width: "100%"
  },
  desktopRightCol: {
    flex: 1,
    minWidth: 300,
    ...(Platform.OS === "web"
      ? { position: "sticky" as any, top: 80 }
      : { position: "relative" })
  },
  sectionCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
    shadowColor: "#0F172A",
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 16
  },
  stepNum: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center"
  },
  stepNumText: {
    color: "#FFFFFF",
    fontWeight: "900",
    fontSize: 14
  },
  stepHeaderCopy: {
    flex: 1
  },
  stepTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    flexWrap: "wrap"
  },
  stepTitle: {
    fontSize: 17,
    fontWeight: "800"
  },
  countBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8
  },
  countBadgeText: {
    fontSize: 11,
    fontWeight: "800"
  },
  stepSub: {
    fontSize: 12,
    marginTop: 2
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 14
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    padding: 0,
    ...Platform.select({
      web: { outlineStyle: "none" as any }
    })
  },
  vehicleScroll: {
    gap: 12,
    paddingVertical: 4
  },
  vehicleCard: {
    width: 170,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1
  },
  vehicleCardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8
  },
  checkedBadge: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center"
  },
  vehicleModelName: {
    fontSize: 15,
    fontWeight: "800"
  },
  vehicleVariant: {
    fontSize: 11,
    marginTop: 2,
    marginBottom: 8
  },
  tagRow: {
    flexDirection: "row",
    gap: 6,
    flexWrap: "wrap"
  },
  pillTag: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6
  },
  pillTagText: {
    fontSize: 10,
    fontWeight: "700"
  },
  presetSection: {
    marginBottom: 16
  },
  presetHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 8,
    flexWrap: "wrap"
  },
  addPackBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 16,
    borderWidth: 1
  },
  addPackBtnText: {
    fontSize: 11.5,
    fontWeight: "800"
  },
  presetRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap"
  },
  packChipWrap: {
    flexDirection: "row",
    alignItems: "center"
  },
  packDeleteHit: {
    marginLeft: 4
  },
  presetLabel: {
    fontSize: 12,
    fontWeight: "700"
  },
  presetBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1
  },
  presetBtnText: {
    fontSize: 11.5,
    fontWeight: "700"
  },
  filterArea: {
    marginBottom: 16
  },
  categoryScroll: {
    gap: 8,
    paddingVertical: 4
  },
  categoryTab: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1
  },
  categoryTabText: {
    fontSize: 12,
    fontWeight: "700"
  },
  accessoryGrid: {
    gap: 10
  },
  emptyBox: {
    padding: 30,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    gap: 8
  },
  emptyText: {
    fontSize: 13,
    textAlign: "center"
  },
  accCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10
  },
  accCardMain: {
    flex: 1,
    minWidth: 0
  },
  accBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 4
  },
  stockCountChip: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4
  },
  stockCountChipText: {
    fontSize: 10,
    fontWeight: "700"
  },
  categoryBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4
  },
  categoryBadgeText: {
    fontSize: 10,
    fontWeight: "700"
  },
  skuText: {
    fontSize: 11,
    fontWeight: "600"
  },
  accName: {
    fontSize: 15,
    fontWeight: "800"
  },
  accDesc: {
    fontSize: 11.5,
    marginTop: 3,
    lineHeight: 16
  },
  priceBreakdownRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 6,
    flexWrap: "wrap"
  },
  partPrice: {
    fontSize: 11.5,
    fontWeight: "600"
  },
  installPrice: {
    fontSize: 11.5,
    fontWeight: "600"
  },
  gstTag: {
    fontSize: 11.5,
    fontWeight: "600"
  },
  variantContainer: {
    marginTop: 8,
    marginBottom: 4,
  },
  variantHeader: {
    fontSize: 11,
    fontWeight: "600",
    marginBottom: 4,
  },
  variantScroll: {
    flexDirection: "row",
    gap: 6,
    paddingVertical: 2,
  },
  variantChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  variantColorDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.2)",
  },
  variantChipText: {
    fontSize: 10.5,
  },
  accCardRight: {
    alignItems: "flex-end",
    gap: 8,
    flexShrink: 0
  },
  accPriceHighlight: {
    fontSize: 15,
    fontWeight: "900"
  },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 8
  },
  addBtnText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "800"
  },
  stepperWrap: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 8,
    overflow: "hidden"
  },
  stepperBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6
  },
  stepperQty: {
    paddingHorizontal: 8,
    fontWeight: "900",
    fontSize: 13
  },
  summaryCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
    shadowColor: "#0F172A",
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 3
  },
  summaryHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 16
  },
  summaryTitle: {
    fontSize: 18,
    fontWeight: "900"
  },
  vehicleSummaryBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderRadius: 12,
    marginBottom: 16
  },
  vehicleSummaryName: {
    fontSize: 14,
    fontWeight: "800"
  },
  vehicleSummaryVariant: {
    fontSize: 11.5,
    marginTop: 1
  },
  selectedHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8
  },
  selectedHeading: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.8
  },
  scrollHintText: {
    fontSize: 11,
    fontWeight: "600"
  },
  emptySelectedBox: {
    paddingVertical: 18,
    paddingHorizontal: 16,
    borderRadius: 12,
    alignItems: "center",
    marginBottom: 16
  },
  emptySelectedText: {
    fontSize: 12,
    textAlign: "center",
    lineHeight: 18
  },
  selectedListWrapper: {
    maxHeight: 240,
    borderRadius: 12,
    borderWidth: 1,
    overflow: "hidden",
    marginBottom: 16
  },
  selectedItemsScrollView: {
    maxHeight: 240
  },
  selectedItemsScrollContent: {
    paddingHorizontal: 12,
    paddingVertical: 4
  },
  selectedRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10
  },
  selectedItemName: {
    fontSize: 13,
    fontWeight: "700"
  },
  selectedItemQty: {
    fontSize: 11,
    marginTop: 1
  },
  selectedItemPrice: {
    fontSize: 13,
    fontWeight: "800",
    paddingRight: 6
  },
  removeItemBtn: {
    padding: 4
  },
  calcBox: {
    borderTopWidth: 1,
    paddingTop: 14,
    gap: 8
  },
  calcRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center"
  },
  calcLabel: {
    fontSize: 13,
    fontWeight: "600"
  },
  calcValue: {
    fontSize: 13,
    fontWeight: "700"
  },
  discountRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center"
  },
  discountInput: {
    width: 80,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6,
    borderWidth: 1,
    fontSize: 13,
    fontWeight: "700",
    textAlign: "right",
    ...Platform.select({
      web: { outlineStyle: "none" as any }
    })
  },
  grandTotalRow: {
    borderTopWidth: 2,
    paddingTop: 12,
    marginTop: 6,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center"
  },
  grandTotalLabel: {
    fontSize: 17,
    fontWeight: "900"
  },
  grandTotalSub: {
    fontSize: 11
  },
  grandTotalValue: {
    fontSize: 22,
    fontWeight: "900"
  },
  actionButtonsCol: {
    marginTop: 20,
    gap: 10
  },
  primarySaveBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
    shadowColor: "#DC2626",
    shadowOpacity: 0.25,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3
  },
  primarySaveBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800"
  },
  secondaryActionsRow: {
    flexDirection: "row",
    gap: 10
  },
  secondaryBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: "700"
  },
  primaryBillBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
    shadowColor: "#059669",
    shadowOpacity: 0.25,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3
  },
  revertManageBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    marginTop: 2
  },
  revertManageBtnText: {
    fontSize: 12.5,
    fontWeight: "800"
  },
  clearBtn: {
    alignItems: "center",
    paddingVertical: 10,
    marginTop: 4
  },
  clearBtnText: {
    fontSize: 12.5,
    fontWeight: "600",
    textDecorationLine: "underline"
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.65)",
    justifyContent: "center",
    alignItems: "center",
    padding: 18
  },
  modalCard: {
    width: "100%",
    maxWidth: 460,
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 12
  },
  modalHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: "800"
  },
  modalSubNote: {
    fontSize: 12.5,
    lineHeight: 18,
    marginBottom: 14
  },
  modalLabel: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.5,
    marginBottom: 6
  },
  modalInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontWeight: "600",
    ...Platform.select({
      web: { outlineStyle: "none" as any }
    })
  },
  modalListScroll: {
    maxHeight: 280,
    marginTop: 6
  },
  modalListRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 8
  },
  modalItemTitle: {
    fontSize: 13.5,
    fontWeight: "700"
  },
  modalItemSub: {
    fontSize: 11.5,
    marginTop: 2
  },
  stockImpactBox: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    gap: 8,
    marginBottom: 6
  },
  stockImpactRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingBottom: 6,
    borderBottomWidth: 1
  },
  stockImpactName: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: "600"
  },
  stockImpactDelta: {
    fontSize: 12.5,
    fontWeight: "800"
  },
  stockImpactTotalRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 4
  },
  billedOrderCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 10
  },
  revertInlineBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8
  },
  revertInlineBtnText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "800"
  },
  modalBtnRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 18
  },
  modalCancelBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1
  },
  modalCancelText: {
    fontSize: 13.5,
    fontWeight: "700"
  },
  modalSaveBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    borderRadius: 10
  },
  modalSaveText: {
    color: "#FFFFFF",
    fontSize: 13.5,
    fontWeight: "800"
  },
  accCardTopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12
  },
  accThumbWrap: {
    width: 60,
    height: 60,
    borderRadius: 12,
    borderWidth: 1,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0
  },
  accThumbImg: {
    width: "100%",
    height: "100%"
  },
  photoModalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.72)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20
  },
  photoModalCard: {
    width: "100%",
    maxWidth: 460,
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 12
  },
  photoModalHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  photoModalTitle: {
    fontSize: 16,
    fontWeight: "800"
  },
  photoModalSub: {
    fontSize: 12,
    marginTop: 2
  },
  photoModalClose: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center"
  },
  photoModalImage: {
    width: "100%",
    height: 280,
    borderRadius: 12,
    backgroundColor: "#0F172A"
  },
  photoModalDesc: {
    fontSize: 13,
    lineHeight: 18
  },
  taxModePill: {
    flex: 1,
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: "center"
  },
  taxModePillText: {
    fontSize: 11.5,
    fontWeight: "700"
  },
  billProofThumb: {
    width: 52,
    height: 52,
    borderRadius: 8,
    backgroundColor: "#0F172A"
  },
  billUploadBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1
  },
  billUploadBtnText: {
    fontSize: 12,
    fontWeight: "700"
  }
});
