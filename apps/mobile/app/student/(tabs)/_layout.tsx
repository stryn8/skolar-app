// Student tabs: Home, Timetable, Grades, Syllabus and Profile in a floating bar (port spec 3.6).
// Subject details, a subject's syllabus and notifications open above the tabs in the stack.
import { TabList, TabSlot, TabTrigger, Tabs } from 'expo-router/ui';
import { FloatingTabBar, TabButton } from '@/ui/TabBar';

export default function StudentTabs() {
  return (
    <Tabs>
      <TabSlot />
      <TabList asChild>
        <FloatingTabBar>
          <TabTrigger name="index" href="/student" asChild>
            <TabButton icon="home" label="Home" />
          </TabTrigger>
          <TabTrigger name="timetable" href="/student/timetable" asChild>
            <TabButton icon="timetable" label="Timetable" />
          </TabTrigger>
          <TabTrigger name="grades" href="/student/grades" asChild>
            <TabButton icon="grades" label="Grades" />
          </TabTrigger>
          <TabTrigger name="syllabus" href="/student/syllabus" asChild>
            <TabButton icon="syllabus" label="Syllabus" />
          </TabTrigger>
          <TabTrigger name="profile" href="/student/profile" asChild>
            <TabButton icon="profile" label="Profile" />
          </TabTrigger>
        </FloatingTabBar>
      </TabList>
    </Tabs>
  );
}
