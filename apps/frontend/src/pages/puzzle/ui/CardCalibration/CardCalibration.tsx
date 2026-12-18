import { useState } from "react";

import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowsHorizontalIcon,
  MinusIcon,
  PlusIcon,
} from "@phosphor-icons/react";

import { cardWidthForKey, clampCardWidth } from "#/pages/puzzle/model/device-catalog.ts";
import styles from "#/pages/puzzle/ui/CardCalibration/CardCalibration.module.css";
import { StudentIdIcon } from "#/pages/puzzle/ui/StudentIdIcon/index.ts";
import { Button, LiveStatus } from "#/shared/ui/index.ts";

type CardCalibrationProps = {
  initialWidthPx: number;
  onConfirm: (cardWidthPx: number) => void;
};

export const CardCalibration = ({ initialWidthPx, onConfirm }: CardCalibrationProps) => {
  const [step, setStep] = useState<"prepare" | "measure">("prepare");
  const [widthPx, setWidthPx] = useState(() => clampCardWidth(initialWidthPx, window.innerWidth));
  return (
    <div className={styles.root}>
      <p className={styles.progress}>Step {step === "prepare" ? 1 : 2} of 2</p>
      <LiveStatus className={styles.title}>
        {step === "prepare" ? "Get your student ID" : "Touch the card's right edge"}
      </LiveStatus>
      {step === "prepare" && (
        <>
          <StudentIdIcon className={styles.illustration} />
          <p className={styles.guide}>
            You will hold it against the screen to measure the screen size. Any card of the same
            size works too.
          </p>
          <Button
            variant="primary"
            onClick={() => {
              setStep("measure");
            }}
          >
            I have it
            <ArrowRightIcon weight="bold" aria-hidden="true" />
          </Button>
        </>
      )}
      {step === "measure" && (
        <>
          <p className={styles.guide}>Hold the card upright in the top-left corner of the box.</p>
          <div
            className={styles.stage}
            role="slider"
            tabIndex={0}
            aria-label="Card width"
            aria-valuemin={0}
            aria-valuemax={Math.round(window.innerWidth)}
            aria-valuenow={Math.round(widthPx)}
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              setWidthPx(
                clampCardWidth(
                  event.clientX - event.currentTarget.getBoundingClientRect().left,
                  event.currentTarget.clientWidth,
                ),
              );
            }}
            onPointerMove={(event) => {
              if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                setWidthPx(
                  clampCardWidth(
                    event.clientX - event.currentTarget.getBoundingClientRect().left,
                    event.currentTarget.clientWidth,
                  ),
                );
              }
            }}
            onKeyDown={(event) => {
              const next = cardWidthForKey(event.key, widthPx, event.currentTarget.clientWidth);
              if (next !== null) {
                event.preventDefault();
                setWidthPx(next);
              }
            }}
          >
            <div className={styles.card} style={{ width: `${widthPx}px` }}>
              <span className={styles.handle}>
                <ArrowsHorizontalIcon weight="bold" aria-hidden="true" />
              </span>
            </div>
          </div>
          <div className={styles.controls}>
            <Button
              aria-label="Narrower"
              onClick={() => {
                setWidthPx(clampCardWidth(widthPx - 1, window.innerWidth));
              }}
            >
              <MinusIcon weight="bold" aria-hidden="true" />
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                onConfirm(widthPx);
              }}
            >
              Done
            </Button>
            <Button
              aria-label="Wider"
              onClick={() => {
                setWidthPx(clampCardWidth(widthPx + 1, window.innerWidth));
              }}
            >
              <PlusIcon weight="bold" aria-hidden="true" />
            </Button>
          </div>
          <Button
            className={styles.back}
            onClick={() => {
              setStep("prepare");
            }}
          >
            <ArrowLeftIcon weight="bold" aria-hidden="true" />
            Back
          </Button>
        </>
      )}
    </div>
  );
};
