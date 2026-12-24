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
  displayCategoryName,
} from "../core/format";

export default function renderCategoryDeleteModalView(ctx) {
  const {
    cancelDeleteCategory,
    categories,
    categoryDeleteResolution,
    categoryDeleteTargetId,
    categoryPendingDeleteId,
    confirmDeleteCategory,
    setCategoryDeleteResolution,
    setCategoryDeleteTargetId,
    sports,
    t,
  } = ctx;

    if (!categoryPendingDeleteId) {
      return null;
    }
    const pendingCategory = categories.find(
      (category) => category.id === categoryPendingDeleteId
    );
    const sportsInPendingCategory = sports.filter(
      (sport) => sport.categoryId === categoryPendingDeleteId
    );
    const otherCategoriesForMove = categories.filter(
      (category) => category.id !== categoryPendingDeleteId
    );
    const moveBlocked =
      sportsInPendingCategory.length > 0 &&
      categoryDeleteResolution === "move" &&
      !categoryDeleteTargetId;
    return (
      <Modal
        visible={!!categoryPendingDeleteId}
        animationType="fade"
        transparent
        onRequestClose={cancelDeleteCategory}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={[styles.modalTitle, styles.categoryDeleteWarningTitle]}>
              {t("label.categoryDeleteWarningTitle")}
            </Text>
            <Text style={styles.modalSubtitle}>
              {t("label.categoryDeleteWarningBody", {
                name: pendingCategory?.name || "",
              })}
            </Text>
            {sportsInPendingCategory.length > 0 ? (
              <>
                <Text style={styles.helperText}>
                  {t("label.categoryDeleteSportsCount", {
                    count: sportsInPendingCategory.length,
                  })}
                </Text>
                <View style={styles.categoryDeleteChoiceRow}>
                  <Pressable
                    style={[
                      styles.quickActionButton,
                      categoryDeleteResolution === "delete" &&
                        styles.quickActionButtonActive,
                    ]}
                    onPress={() => setCategoryDeleteResolution("delete")}
                  >
                    <Text
                      style={[
                        styles.quickActionText,
                        categoryDeleteResolution === "delete" &&
                          styles.quickActionTextActive,
                      ]}
                    >
                      {t("label.categoryDeleteSportsToo")}
                    </Text>
                  </Pressable>
                  {otherCategoriesForMove.length > 0 ? (
                    <Pressable
                      style={[
                        styles.quickActionButton,
                        categoryDeleteResolution === "move" &&
                          styles.quickActionButtonActive,
                      ]}
                      onPress={() => setCategoryDeleteResolution("move")}
                    >
                      <Text
                        style={[
                          styles.quickActionText,
                          categoryDeleteResolution === "move" &&
                            styles.quickActionTextActive,
                        ]}
                      >
                        {t("label.categoryDeleteMoveSports")}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
                {categoryDeleteResolution === "move" ? (
                  <View style={styles.quickActionsRow}>
                    {otherCategoriesForMove.map((category) => (
                      <Pressable
                        key={category.id}
                        style={[
                          styles.quickActionButton,
                          categoryDeleteTargetId === category.id &&
                            styles.quickActionButtonActive,
                        ]}
                        onPress={() => setCategoryDeleteTargetId(category.id)}
                      >
                        <Text
                          style={[
                            styles.quickActionText,
                            categoryDeleteTargetId === category.id &&
                              styles.quickActionTextActive,
                          ]}
                        >
                          {displayCategoryName(category)}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                ) : null}
              </>
            ) : null}
            <View style={styles.modalActions}>
              <Pressable style={styles.secondaryButton} onPress={cancelDeleteCategory}>
                <Text style={styles.secondaryButtonText}>{t("label.cancel")}</Text>
              </Pressable>
              <Pressable
                style={[
                  styles.primaryButton,
                  styles.detailDangerButton,
                  moveBlocked && styles.categoryDeleteButtonDisabled,
                ]}
                disabled={moveBlocked}
                onPress={confirmDeleteCategory}
              >
                <Text style={styles.primaryButtonText}>
                  {t("label.categoryDeleteConfirmButton")}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    );
  }
