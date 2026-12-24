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
  SPORT_COLOR_POOL,
} from "../core/sports";

export default function renderColorPickerModalView(ctx) {
  const {
    colorPickerSelection,
    colorPickerVisible,
    setColorPickerSelection,
    setColorPickerVisible,
    setSportModalColorId,
    t,
  } = ctx;

    if (!colorPickerVisible) {
      return null;
    }
    return (
      <Modal
        visible
        animationType="slide"
        transparent
        onRequestClose={() => setColorPickerVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, styles.colorPickerCard]}>
            <Text style={styles.modalTitle}>{t("label.chooseSportColor")}</Text>
            <Text style={styles.modalSubtitle}>
              {t("label.chooseSportColorHint")}
            </Text>
            <View style={styles.colorPickerGrid}>
              {SPORT_COLOR_POOL.map((color, index) => (
                <Pressable
                  key={`sport-color-${color}-${index}`}
                  style={[
                    styles.colorPickerSwatch,
                    colorPickerSelection === index &&
                      styles.colorPickerSwatchActive,
                    { backgroundColor: color },
                  ]}
                  onPress={() => setColorPickerSelection(index)}
                />
              ))}
            </View>
            <View style={styles.modalActions}>
              <Pressable
                style={styles.secondaryButton}
                onPress={() => setColorPickerVisible(false)}
              >
                <Text style={styles.secondaryButtonText}>
                  {t("label.cancel")}
                </Text>
              </Pressable>
              <Pressable
                style={styles.primaryButton}
                onPress={() => {
                  if (Number.isInteger(colorPickerSelection)) {
                    setSportModalColorId(colorPickerSelection);
                  }
                  setColorPickerVisible(false);
                }}
              >
                <Text style={styles.primaryButtonText}>
                  {t("label.confirm")}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    );
  }
