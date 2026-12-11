import { Stack } from 'expo-router/stack'

import { ClusterUiSelect } from '@/features/cluster/ui/cluster-ui-select'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { ShellUiHeaderTitle } from '@/features/shell/ui/shell-ui-page-header'

export default function HotLayout() {
  const { foregroundColor, navigationHeaderOptions, tintColor } = useTheme()

  return (
    <Stack
      screenOptions={{
        gestureEnabled: true,
        ...navigationHeaderOptions,
      }}
    >
      <Stack.Screen
        name="index"
        options={{
          headerTitle: () => (
            <ShellUiHeaderTitle
              foregroundColor={foregroundColor}
              icon="flame-outline"
              tintColor={tintColor}
              title="Seeker Trending"
            />
          ),
          title: 'Hot',
        }}
      />
      <Stack.Screen name="coin" options={{ title: 'Coin' }} />
      <Stack.Screen
        name="swap"
        options={{
          headerRight: () => <ClusterUiSelect contentWidth={280} triggerClassName="min-w-32 rounded-xl px-3 py-2" />,
          title: 'Swap',
        }}
      />
    </Stack>
  )
}
