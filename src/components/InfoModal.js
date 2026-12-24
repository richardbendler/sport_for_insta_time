import React from "react";
import {
  Modal,
  Pressable,
  Text,
  View,
} from "react-native";
import {
  styles,
} from "../styles";
import {
  formatFactorValue,
} from "../core/sports";
import {
  ADMIN_FACTOR_REPS,
  ADMIN_FACTOR_TIME,
  ADMIN_FACTOR_WEIGHTED,
} from "../core/config";

export default function renderInfoModalView(ctx) {
  const {
    infoModalKey,
    repsShort,
    screenTimeFeaturesEnabled,
    setInfoModalKey,
    t,
  } = ctx;

    if (!infoModalKey) {
      return null;
    }
    return (
      <Modal
        visible={!!infoModalKey}
        animationType="fade"
        transparent
        onRequestClose={() => setInfoModalKey(null)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setInfoModalKey(null)}
        >
          <Pressable
            style={styles.modalCard}
            onPress={(event) => event.stopPropagation()}
          >
            <Text style={styles.modalTitle}>
              {infoModalKey === "type"
                ? t("label.typeInfoTitle")
                : infoModalKey === "difficulty"
                ? t("label.difficultyLabel")
                : t("label.weightExerciseInfoTitle")}
            </Text>
            <Text style={styles.modalSubtitle}>
              {infoModalKey === "type"
                ? t("label.typeHelp")
                : infoModalKey === "difficulty"
                ? t("label.difficultyDescription")
                : t("label.weightExerciseInfoBody")}
            </Text>
            {infoModalKey === "difficulty" && screenTimeFeaturesEnabled ? (
              <View style={styles.difficultyFormulaList}>
                <View style={styles.difficultyFormulaRow}>
                  <Text style={styles.difficultyFormulaLabel}>
                    {t("label.formulaTimeBased")}
                  </Text>
                  <Text style={styles.difficultyFormulaValue}>
                    {t("label.formulaTimeUnit")} ×{" "}
                    {formatFactorValue(ADMIN_FACTOR_TIME)} ×{" "}
                    {t("label.formulaUserFactor")}
                  </Text>
                </View>
                <View style={styles.difficultyFormulaRow}>
                  <Text style={styles.difficultyFormulaLabel}>
                    {t("label.formulaRepsBased")}
                  </Text>
                  <Text style={styles.difficultyFormulaValue}>
                    {repsShort} × {formatFactorValue(ADMIN_FACTOR_REPS)} ×{" "}
                    {t("label.formulaUserFactor")}
                  </Text>
                </View>
                <View style={styles.difficultyFormulaRow}>
                  <Text style={styles.difficultyFormulaLabel}>
                    {t("label.formulaWeighted")}
                  </Text>
                  <Text style={styles.difficultyFormulaValue}>
                    {t("label.weightUnit")} × {repsShort} ×{" "}
                    {t("label.formulaUserFactor")} ×{" "}
                    {formatFactorValue(ADMIN_FACTOR_WEIGHTED)}
                  </Text>
                </View>
              </View>
            ) : null}
            <View style={styles.modalActions}>
              <Pressable
                style={styles.secondaryButton}
                onPress={() => setInfoModalKey(null)}
              >
                <Text style={styles.secondaryButtonText}>{t("label.close")}</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    );
  }
