// Adapted from the React Native Reusables Button, Text, Input, Card and Badge.
import { cva } from 'class-variance-authority';
import { clsx, type ClassValue } from 'clsx';
import { createContext, useContext, type ComponentProps } from 'react';
import { Pressable, Text as NativeText, TextInput, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { twMerge } from 'tailwind-merge';
import { useResolveClassNames } from 'uniwind';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const TextClassContext = createContext<string | undefined>(undefined);
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const buttonBase = 'min-h-11 items-center justify-center rounded-[10px] px-2.5 py-2';
const buttonVariants = cva('', {
  variants: {
    variant: {
      primary: cn(buttonBase, 'bg-primary'),
      secondary: cn(buttonBase, 'bg-secondary'),
      custom: '',
    },
  },
});
const buttonTextVariants = cva('', {
  variants: {
    variant: {
      primary: 'font-bold text-primary-foreground',
      secondary: 'font-bold',
      custom: '',
    },
  },
});

export function Text({ className, ...props }: ComponentProps<typeof NativeText>) {
  const inheritedClass = useContext(TextClassContext);
  return <NativeText className={cn('text-foreground', inheritedClass, className)} {...props} />;
}

export function Input({ className, ...props }: ComponentProps<typeof TextInput>) {
  return (
    <TextInput
      className={cn('min-h-12 rounded-[10px] border border-transparent bg-input px-3 text-foreground focus:border-ring', className)}
      {...props}
    />
  );
}

export function Card({ className, ...props }: ComponentProps<typeof View>) {
  return <View className={cn('rounded-xl bg-card p-3', className)} {...props} />;
}

export function Badge({ className, ...props }: ComponentProps<typeof NativeText>) {
  return <Text className={cn('shrink font-bold text-badge-foreground', className)} {...props} />;
}

type ButtonProps = Omit<PressableProps, 'style' | 'className'> & {
  style?: StyleProp<ViewStyle>;
  variant?: 'primary' | 'secondary' | 'custom';
};

export function Button({
  accessibilityRole = 'button',
  children,
  onPressIn,
  onPressOut,
  style,
  variant = 'secondary',
  ...props
}: ButtonProps) {
  const opacity = useSharedValue(1);
  const feedback = useAnimatedStyle(() => ({ opacity: opacity.value }));
  const variantStyle = useResolveClassNames(buttonVariants({ variant }));

  return (
    <TextClassContext.Provider value={buttonTextVariants({ variant })}>
      <AnimatedPressable
        {...props}
        accessibilityRole={accessibilityRole}
        style={[variantStyle, style, feedback]}
        onPressIn={event => {
          opacity.value = withTiming(0.78, { duration: 90, reduceMotion: ReduceMotion.System });
          onPressIn?.(event);
        }}
        onPressOut={event => {
          opacity.value = withTiming(1, { duration: 140, reduceMotion: ReduceMotion.System });
          onPressOut?.(event);
        }}
      >
        {children}
      </AnimatedPressable>
    </TextClassContext.Provider>
  );
}

