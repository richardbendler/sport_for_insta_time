import React from "react";
import {
  manualTimeSecondsFromParts,
  parsePositiveNumber,
  screenSecondsForEntry,
} from "../core/rewards";
import {
  Modal,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  styles,
} from "../styles";
import {
  formatScreenTime,
} from "../core/format";

export default function renderManualTimeModalView(ctx) {
  const {
    handleManualTimeLog,
    isManualTimeModalOpen,
    manualTimeHours,
    manualTimeHoursRef,
    manualTimeKm,
    manualTimeKmRef,
    manualTimeMinutes,
    manualTimeMinutesRef,
    manualTimeSeconds,
    manualTimeSecondsRef,
    screenTimeFeaturesEnabled,
    selectedSport,
    setIsManualTimeModalOpen,
    setManualTimeHours,
    setManualTimeKm,
    setManualTimeMinutes,
    setManualTimeSeconds,
    t,
  } = ctx;

    if (!isManualTimeModalOpen || !selectedSport || selectedSport.type !== "time") {
      return null;
    }
    const manualTimeInputSeconds = manualTimeSecondsFromParts(
      manualTimeHours,
      manualTimeMinutes,
      manualTimeSeconds
    );
    const manualTimeKmValue = parsePositiveNumber(manualTimeKm);
    const manualTimePreviewSeconds =
      manualTimeInputSeconds > 0
        ? screenSecondsForEntry(selectedSport, {
            seconds: manualTimeInputSeconds,
            km: manualTimeKmValue,
          })
        : 0;
    return (
      <Modal
        visible={isManualTimeModalOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setIsManualTimeModalOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, styles.manualTimeModalCard]}>
            <Text style={styles.modalTitle}>{t("label.manualTimeEntryTitle")}</Text>
            <Text style={styles.modalSubtitle}>{t("label.manualTimeEntryHint")}</Text>
            <View style={styles.manualTimeModalBody}>
              <View style={styles.manualTimeInputsRow}>
                <View style={styles.manualTimeInputWrap}>
                  <Text style={styles.manualTimeInputLabel}>
                    {t("label.manualTimeEntryHours")}
                  </Text>
                  <TextInput
                    style={[styles.input, styles.manualTimeInput]}
                    ref={manualTimeHoursRef}
                    value={manualTimeHours}
                    onChangeText={setManualTimeHours}
                    placeholder={t("label.manualTimeEntryHours")}
                    placeholderTextColor="#7a7a7a"
                    keyboardType="decimal-pad"
                    maxLength={5}
                  />
                </View>
                <View style={styles.manualTimeInputWrap}>
                  <Text style={styles.manualTimeInputLabel}>
                    {t("label.manualTimeEntryMinutes")}
                  </Text>
                  <TextInput
                    style={[styles.input, styles.manualTimeInput]}
                    ref={manualTimeMinutesRef}
                    value={manualTimeMinutes}
                    onChangeText={setManualTimeMinutes}
                    placeholder={t("label.manualTimeEntryMinutes")}
                    placeholderTextColor="#7a7a7a"
                    keyboardType="decimal-pad"
                    maxLength={5}
                  />
                </View>
                <View style={styles.manualTimeInputWrap}>
                  <Text style={styles.manualTimeInputLabel}>
                    {t("label.manualTimeEntrySeconds")}
                  </Text>
                  <TextInput
                    style={[styles.input, styles.manualTimeInput]}
                    ref={manualTimeSecondsRef}
                    value={manualTimeSeconds}
                    onChangeText={setManualTimeSeconds}
                    placeholder={t("label.manualTimeEntrySeconds")}
                    placeholderTextColor="#7a7a7a"
                    keyboardType="number-pad"
                    maxLength={2}
                  />
                </View>
              </View>
              <View style={styles.manualTimeInputsRow}>
                <View style={styles.manualTimeInputWrap}>
                  <Text style={styles.manualTimeInputLabel}>
                    {t("label.distanceKm")}
                  </Text>
                  <TextInput
                    style={[styles.input, styles.manualTimeInput]}
                    ref={manualTimeKmRef}
                    value={manualTimeKm}
                    onChangeText={setManualTimeKm}
                    placeholder="5.0"
                    placeholderTextColor="#7a7a7a"
                    keyboardType="decimal-pad"
                    maxLength={6}
                  />
                </View>
              </View>
              <Text style={styles.manualEntryHelper}>
                {t("label.distanceKmHint")}
              </Text>
              {screenTimeFeaturesEnabled ? (
                <Text style={styles.manualEntryPreview}>
                  {t("label.manualTimeEntryPreview")}:{" "}
                  {formatScreenTime(manualTimePreviewSeconds)}
                </Text>
              ) : null}
            </View>
            <View style={styles.modalActions}>
              <Pressable
                style={styles.secondaryButton}
                onPress={() => setIsManualTimeModalOpen(false)}
              >
                <Text style={styles.secondaryButtonText}>{t("label.cancel")}</Text>
              </Pressable>
              <Pressable
                style={styles.primaryButton}
                onPress={handleManualTimeLog}
              >
                <Text style={styles.primaryButtonText}>
                  {t("label.manualTimeEntryButton")}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    );
  }
