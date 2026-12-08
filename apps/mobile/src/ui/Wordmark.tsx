import { Image, type ImageProps } from 'react-native';

const source = require('../../assets/images/wordmark.png');
/** The cropped wordmark is 561 x 157 px. */
export const WORDMARK_RATIO = 561 / 157;
/** Width of the word on the splash screen: imageWidth 250 of a 1024 px image with the word 561 px wide. */
export const SPLASH_WORDMARK_WIDTH = (250 * 561) / 1024;

/** The green "Skolar" wordmark (image, not text, so it matches the splash exactly). */
export function Wordmark({ width, style, ...rest }: Omit<ImageProps, 'source'> & { width: number }) {
  return (
    <Image
      {...rest}
      source={source}
      accessibilityRole="header"
      accessibilityLabel="Skolar"
      style={[{ width, height: width / WORDMARK_RATIO }, style]}
    />
  );
}
