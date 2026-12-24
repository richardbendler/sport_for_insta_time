import React from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  styles,
} from "../styles";
import {
  displayCategoryName,
} from "../core/format";
import {
  COLORS,
} from "../theme";

export default function renderCategoriesModalView(ctx) {
  const {
    ActionGlyph,
    categories,
    categoriesModalOpen,
    categoryRenameId,
    categoryRenameValue,
    createCategory,
    newCategoryName,
    renameCategory,
    setCategoriesModalOpen,
    setCategoryRenameId,
    setCategoryRenameValue,
    setNewCategoryName,
    sports,
    startDeleteCategory,
    t,
  } = ctx;

    if (!categoriesModalOpen) {
      return null;
    }
    return (
      <Modal
        visible={categoriesModalOpen}
        animationType="fade"
        transparent
        onRequestClose={() => setCategoriesModalOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{t("label.manageCategories")}</Text>
            <ScrollView style={styles.categoryListScroll}>
              {categories.length === 0 ? (
                <Text style={styles.helperText}>{t("label.noCategoriesYet")}</Text>
              ) : (
                categories.map((category) => {
                  const count = sports.filter(
                    (sport) => sport.categoryId === category.id
                  ).length;
                  const isRenaming = categoryRenameId === category.id;
                  return (
                    <View key={category.id} style={styles.categoryRow}>
                      {isRenaming ? (
                        <TextInput
                          style={[styles.input, styles.categoryRenameInput]}
                          value={categoryRenameValue}
                          onChangeText={setCategoryRenameValue}
                          autoFocus
                          onSubmitEditing={() =>
                            renameCategory(category.id, categoryRenameValue)
                          }
                        />
                      ) : (
                        <Pressable
                          style={styles.categoryRowNameButton}
                          onPress={() => {
                            setCategoryRenameId(category.id);
                            setCategoryRenameValue(category.name);
                          }}
                        >
                          <Text style={styles.categoryRowName}>
                            {displayCategoryName(category)}
                          </Text>
                          <Text style={styles.categoryRowCount}>
                            {t("label.categorySportCount", { count })}
                          </Text>
                        </Pressable>
                      )}
                      <View style={styles.categoryRowActions}>
                        {isRenaming ? (
                          <Pressable
                            style={styles.iconAction}
                            onPress={() =>
                              renameCategory(category.id, categoryRenameValue)
                            }
                          >
                            <Text style={styles.categoryRowConfirm}>✓</Text>
                          </Pressable>
                        ) : null}
                        <Pressable
                          style={styles.iconAction}
                          onPress={() => startDeleteCategory(category.id)}
                        >
                          <ActionGlyph type="delete" color={COLORS.text} />
                        </Pressable>
                      </View>
                    </View>
                  );
                })
              )}
            </ScrollView>
            <View style={styles.categoryAddRow}>
              <TextInput
                style={[styles.input, styles.categoryAddInput]}
                value={newCategoryName}
                onChangeText={setNewCategoryName}
                placeholder={t("label.newCategoryPlaceholder")}
                placeholderTextColor="#7a7a7a"
                onSubmitEditing={() => createCategory(newCategoryName)}
              />
              <Pressable
                style={[styles.primaryButton, styles.categoryAddButton]}
                onPress={() => createCategory(newCategoryName)}
              >
                <Text style={styles.primaryButtonText}>+</Text>
              </Pressable>
            </View>
            <Pressable
              style={styles.secondaryButton}
              onPress={() => setCategoriesModalOpen(false)}
            >
              <Text style={styles.secondaryButtonText}>{t("label.close")}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    );
  }
