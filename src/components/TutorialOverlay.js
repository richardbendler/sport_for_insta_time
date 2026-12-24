import React from "react";
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  styles,
} from "../styles";

export default function renderTutorialOverlayView(ctx) {
  const {
    advanceTutorial,
    completeTutorial,
    finishTutorial,
    height,
    isTutorialLastStep,
    overlayOffset,
    setTutorialCardHeight,
    t,
    tutorialActive,
    tutorialCardHeight,
    tutorialFingerScale,
    tutorialOverlayRef,
    tutorialStep,
    tutorialTarget,
    width,
  } = ctx;

    if (!tutorialActive || !tutorialStep) {
      return null;
    }
    const target = tutorialTarget;
    const hasTarget =
      target &&
      Number.isFinite(target.x) &&
      Number.isFinite(target.y) &&
      Number.isFinite(target.width) &&
      Number.isFinite(target.height);
    const usesTarget = !tutorialStep.hideHighlight && hasTarget;
    const effectiveTarget = usesTarget ? target : null;
    const hasEffectiveTarget = !!effectiveTarget;
    const basePadding = 14;
    const paddingByStep = {
      "tutorial.step.track.title": 8,
      "tutorial.step.addSport.title": 10,
      "tutorial.step.createSportName.title": 6,
      "tutorial.step.createSportIcon.title": 6,
      "tutorial.step.createSportType.title": 6,
      "tutorial.step.createSportDifficulty.title": 6,
      "tutorial.step.createSportWeight.title": 6,
      "tutorial.step.createSportSave.title": 8,
    };
    const highlightPadding =
      paddingByStep[tutorialStep.titleKey] ?? basePadding;
    const minWidthByStep = {
      "tutorial.step.track.title": 48,
    };
    const minHeightByStep = {
      "tutorial.step.track.title": 32,
    };
    const minHighlightWidth = minWidthByStep[tutorialStep.titleKey] ?? 56;
    const minHighlightHeight = minHeightByStep[tutorialStep.titleKey] ?? 40;
    const highlightScaleByStep = {
      "tutorial.step.track.title": 0.7,
      "tutorial.step.samplePushupInfo.title": 0.7,
    };
    const highlightScale = highlightScaleByStep[tutorialStep.titleKey] ?? 1;
    const safeTargetWidth = effectiveTarget?.width ?? 0;
    const safeTargetHeight = effectiveTarget?.height ?? 0;
    const baseWidth = Math.max(safeTargetWidth + highlightPadding * 2, minHighlightWidth);
    const baseHeight = Math.max(
      safeTargetHeight + highlightPadding * 2,
      minHighlightHeight
    );
    const forcedHighlightWidthByStep = {
      "tutorial.step.track.title": width - 32,
    };
    const forcedHighlightLeftByStep = {
      "tutorial.step.track.title": 16,
    };
    const baseHighlightWidth =
      hasEffectiveTarget ? Math.max(baseWidth * highlightScale, minHighlightWidth) : 64;
    const forcedWidth = forcedHighlightWidthByStep[tutorialStep.titleKey];
    const highlightWidth = forcedWidth
      ? Math.min(Math.max(forcedWidth, 64), Math.max(width - 32, 0))
      : baseHighlightWidth;
    const highlightHeight =
      hasEffectiveTarget
        ? Math.max(baseHeight * highlightScale, minHighlightHeight)
        : 64;
    const offsetYByStep = {
      "tutorial.step.back.title": -8,
      "tutorial.step.openSettings.title": -2,
      "tutorial.step.workout.title": -4,
      "tutorial.step.stats.title": -4,
      "tutorial.step.chooseAppAction.title": height * 0.05,
    };
    const offsetXByStep = {
      // Additional horizontal adjustments can be added here.
    };
    const overlayX = overlayOffset?.x ?? 0;
    const overlayY = overlayOffset?.y ?? 0;
    const desiredLeft = hasEffectiveTarget
      ? effectiveTarget.x -
        highlightPadding -
        overlayX +
        (offsetXByStep[tutorialStep.titleKey] ?? 0)
      : (width - highlightWidth) / 2;
    const desiredTop = hasEffectiveTarget
      ? effectiveTarget.y -
        highlightPadding -
        overlayY +
        (offsetYByStep[tutorialStep.titleKey] ?? 0)
      : (height - highlightHeight) / 2;
    const horizontalMax = Math.max(width - highlightWidth, 0);
    const verticalMax = Math.max(height - highlightHeight, 0);
    const forcedLeft = forcedHighlightLeftByStep[tutorialStep.titleKey];
    const highlightLeft =
      forcedLeft !== undefined
        ? Math.min(Math.max(forcedLeft, 0), horizontalMax)
        : Math.min(Math.max(desiredLeft, 0), horizontalMax);
    const highlightTop = Math.min(
      Math.max(desiredTop, 0),
      verticalMax
    );
    const centerX = highlightLeft + highlightWidth / 2;
    const centerY = highlightTop + highlightHeight / 2;
    const cardWidth = Math.min(320, width - 32);
    const estimatedCardHeight = tutorialCardHeight || 160;
    const spaceAbove = centerY - highlightHeight / 2 - 12;
    const spaceBelow = height - (centerY + highlightHeight / 2) - 12;
    const preferBelow = spaceBelow >= estimatedCardHeight || spaceBelow >= spaceAbove;
    const exitButtonSafe = 72;
    const maxTop = Math.max(16, height - estimatedCardHeight - exitButtonSafe);
    const safeCenterTop = Math.max(
      16,
      Math.min((height - estimatedCardHeight) / 2, height - estimatedCardHeight - 16)
    );
    const safeCenterLeft = Math.max(
      16,
      Math.min((width - cardWidth) / 2, width - cardWidth - 16)
    );
    let cardTop = preferBelow
      ? centerY + highlightHeight / 2 + 12
      : centerY - highlightHeight / 2 - 12 - estimatedCardHeight;
    cardTop = Math.min(maxTop, Math.max(16, cardTop));
    const cardLeft = Math.min(
      width - cardWidth - 16,
      Math.max(16, centerX - cardWidth / 2)
    );
    const cardDock = tutorialStep.cardDock;
    const dockTop = Math.min(16, Math.max(0, height - estimatedCardHeight - 16));
    const dockLeft = Math.min(16, Math.max(0, width - cardWidth - 16));
    const finalCardTop =
      cardDock === "top"
        ? dockTop
        : tutorialStep.centerCard
        ? safeCenterTop
        : cardTop;
    const finalCardLeft =
      cardDock === "top"
        ? dockLeft
        : tutorialStep.centerCard
        ? safeCenterLeft
        : cardLeft;
    const highlightBottom = highlightTop + highlightHeight;
    const highlightRight = highlightLeft + highlightWidth;
    const pointerSize = 56;
    const pointerSpacing = 12;
    const pointerCenterX = highlightLeft + highlightWidth / 2;
    const pointerTop = Math.min(
      Math.max(
        highlightBottom - pointerSize + 8,
        pointerSpacing
      ),
      height - pointerSize - pointerSpacing
    );
    const pointerLeft = Math.min(
      Math.max(pointerCenterX - pointerSize / 2, pointerSpacing),
      width - pointerSize - pointerSpacing
    );
    const showHighlight = hasEffectiveTarget && !tutorialStep.hideHighlight;
    const shouldBlockTouches = tutorialStep.blocksTouches ?? true;
    const blockTargetTouches =
      tutorialStep.blockTargetTouches ?? !tutorialStep.requiresAction;
    const showPointer = tutorialStep.requiresAction && hasEffectiveTarget;
    const highlightBackground =
      tutorialStep.highlightColor ??
      (tutorialStep.requiresAction
        ? "rgba(249, 115, 22, 0.12)"
        : "rgba(249, 115, 22, 0.06)");
    const defaultMaskColor = tutorialStep.requiresAction
      ? "rgba(2, 6, 23, 0.72)"
      : "rgba(2, 6, 23, 0.54)";
    const maskColor = tutorialStep.maskColor ?? defaultMaskColor;
    const blockingResponder = { onStartShouldSetResponder: () => true };
    const touchProps = shouldBlockTouches
      ? { ...blockingResponder, pointerEvents: "auto" }
      : { pointerEvents: "none" };
    const bodyText = tutorialStep.bodyKey ? t(tutorialStep.bodyKey) : null;
    const actionLabelKey = tutorialStep.actionLabelKey;
    const defaultActionLabel = isTutorialLastStep
      ? t("tutorial.cta.done")
      : t("tutorial.cta.next");
    const actionLabel = actionLabelKey
      ? t(actionLabelKey)
      : defaultActionLabel;
    const actionHandler = isTutorialLastStep ? completeTutorial : advanceTutorial;
    const showInlineAction = !!tutorialStep.inlineAction;
    const showFooterAction = !tutorialStep.requiresAction && !showInlineAction;
    const renderBlockingAreas = () => {
      if (!hasEffectiveTarget) {
        return (
          <View
            style={[
              styles.tutorialBackdrop,
              StyleSheet.absoluteFillObject,
              { backgroundColor: maskColor },
            ]}
            {...(shouldBlockTouches ? blockingResponder : {})}
            pointerEvents={shouldBlockTouches ? "auto" : "none"}
          />
        );
      }
      return (
        <>
          <View
            style={[
              styles.tutorialBlockingLayer,
              {
                left: 0,
                right: 0,
                top: 0,
                height: highlightTop,
                backgroundColor: maskColor,
              },
            ]}
            {...touchProps}
          />
          <View
            style={[
              styles.tutorialBlockingLayer,
              {
                left: 0,
                right: 0,
                top: highlightBottom,
                bottom: 0,
                backgroundColor: maskColor,
              },
            ]}
            {...touchProps}
          />
          <View
            style={[
              styles.tutorialBlockingLayer,
              {
                left: 0,
                top: highlightTop,
                width: highlightLeft,
                height: highlightHeight,
                backgroundColor: maskColor,
              },
            ]}
            {...touchProps}
          />
          <View
            style={[
              styles.tutorialBlockingLayer,
              {
                top: highlightTop,
                left: highlightRight,
                right: 0,
                height: highlightHeight,
                backgroundColor: maskColor,
              },
            ]}
            {...touchProps}
          />
        </>
      );
    };

    return (
      <View
        style={styles.tutorialOverlay}
        pointerEvents="box-none"
        ref={tutorialOverlayRef}
      >
        {renderBlockingAreas()}
          {showHighlight ? (
            <View
              style={[
                styles.tutorialHighlight,
                {
                  width: highlightWidth,
                  height: highlightHeight,
                  left: highlightLeft,
                  top: highlightTop,
                  backgroundColor: highlightBackground,
                },
              ]}
              {...(blockTargetTouches ? blockingResponder : {})}
              pointerEvents={blockTargetTouches ? "auto" : "none"}
            />
          ) : null}
        {showPointer ? (
          <Animated.View
            style={[
              styles.tutorialPointer,
              {
                left: pointerLeft,
                top: pointerTop,
                transform: [{ scale: tutorialFingerScale }],
              },
            ]}
            pointerEvents="none"
          >
            <Text style={styles.tutorialPointerText}>👆</Text>
          </Animated.View>
        ) : null}
        <Pressable style={styles.tutorialExitButton} onPress={finishTutorial}>
          <Text style={styles.tutorialExitText}>{t("tutorial.cta.exit")}</Text>
        </Pressable>
        <View
          style={[
            styles.tutorialCard,
            { width: cardWidth, left: finalCardLeft, top: finalCardTop },
          ]}
          onLayout={(event) => {
            const nextHeight = event.nativeEvent.layout.height;
            if (Math.abs(nextHeight - tutorialCardHeight) > 1) {
              setTutorialCardHeight(nextHeight);
            }
          }}
        >
          <View
            style={[
              styles.tutorialTitleRow,
              showInlineAction && styles.tutorialTitleRowInline,
            ]}
          >
            <Text style={styles.tutorialTitle}>{t(tutorialStep.titleKey)}</Text>
            {showInlineAction ? (
              <Pressable
                style={[
                  styles.tutorialActionButton,
                  styles.tutorialActionPrimary,
                  styles.tutorialInlineActionButton,
                ]}
                onPress={actionHandler}
              >
                <Text style={styles.tutorialActionPrimaryText}>{actionLabel}</Text>
              </Pressable>
            ) : null}
          </View>
          {bodyText ? (
            <Text style={styles.tutorialBody}>{bodyText}</Text>
          ) : null}
          {showFooterAction ? (
            <View style={styles.tutorialActions}>
              <Pressable
                style={[styles.tutorialActionButton, styles.tutorialActionPrimary]}
                onPress={actionHandler}
              >
                <Text style={styles.tutorialActionPrimaryText}>{actionLabel}</Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      </View>
    );
  }
