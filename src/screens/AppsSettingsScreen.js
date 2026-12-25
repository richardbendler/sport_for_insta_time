import {
  ActivityIndicator,
  FlatList,
  SafeAreaView,
  Text,
  View,
} from "react-native";
import {
  styles,
} from "../styles";
import {
  COLORS,
} from "../theme";
import React from "react";

export default function renderAppsSettingsScreen(ctx) {
  const {
    appsInitialLoadComplete,
    appsLoading,
    grayscaleRestrictedApps,
    renderAppListEmpty,
    renderAppListHeader,
    renderAppRowItem,
    scrollViewRef,
    sortedApps,
    t,
    tutorialAppsScreenRef,
  } = ctx;
    if (!appsInitialLoadComplete) {
      return (
        <SafeAreaView style={styles.container}>
          {renderAppListHeader()}
          <View style={styles.appsInitialLoader}>
            <ActivityIndicator size="large" color={COLORS.accent} />
            <Text style={styles.appsInitialLoaderText}>
              {t("label.loadApps")}
            </Text>
          </View>
        </SafeAreaView>
      );
    }
    return (
      <SafeAreaView style={styles.container}>
        {renderAppListHeader()}
        <FlatList
          ref={(node) => {
            scrollViewRef.current = node;
            tutorialAppsScreenRef.current = node;
          }}
          contentContainerStyle={[styles.scrollContent, styles.appsListContent]}
          data={sortedApps}
          keyExtractor={(app) => app.packageName}
          renderItem={renderAppRowItem}
          ListEmptyComponent={renderAppListEmpty}
          extraData={grayscaleRestrictedApps}
          keyboardShouldPersistTaps="handled"
          initialNumToRender={12}
          windowSize={6}
        />
        {appsLoading ? (
          <View style={styles.appsLoadingOverlay} pointerEvents="none">
            <ActivityIndicator size="large" color={COLORS.accent} />
            <Text style={styles.appsLoadingOverlayText}>
              {t("label.loadApps")}
            </Text>
          </View>
        ) : null}
      </SafeAreaView>
    );
}
