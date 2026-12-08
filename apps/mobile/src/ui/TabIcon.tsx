// Icons for the student tab bar. Home and Grades are the old app's icons (port spec); the
// others are drawn in the same thin, round-ended line style so the row reads as one set.
import { Image } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';

export type TabIconName = 'home' | 'timetable' | 'grades' | 'syllabus' | 'profile';

const images = {
  home: require('../../assets/icons/home.png'),
  grades: require('../../assets/icons/grade.png'),
};

/** Stroke of the old PNG icons (20 px on 512), on a 24 unit box. */
const STROKE = 0.95;

export function TabIcon({ name, color, size = 26 }: { name: TabIconName; color: string; size?: number }) {
  if (name === 'home' || name === 'grades') {
    return <Image source={images[name]} style={{ width: size, height: size }} tintColor={color} />;
  }
  const line = { stroke: color, strokeWidth: STROKE, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'timetable' ? (
        <>
          <Rect x={3} y={4.5} width={18} height={16.5} rx={3.2} {...line} />
          <Line x1={3} y1={9.5} x2={21} y2={9.5} {...line} />
          <Line x1={8} y1={2.5} x2={8} y2={6.5} {...line} />
          <Line x1={16} y1={2.5} x2={16} y2={6.5} {...line} />
          <Line x1={7.5} y1={14} x2={9.5} y2={14} {...line} />
          <Line x1={11} y1={14} x2={13} y2={14} {...line} />
          <Line x1={7.5} y1={17.5} x2={9.5} y2={17.5} {...line} />
        </>
      ) : name === 'syllabus' ? (
        <>
          <Path d="M12 6.2C10 4.6 7.3 4 4 4.2c-.6 0-1 .5-1 1v12.6c0 .6.5 1 1 1 3.2-.1 5.8.5 8 2.2 2.2-1.7 4.8-2.3 8-2.2.5 0 1-.4 1-1V5.2c0-.5-.4-1-1-1-3.3-.2-6 .4-8 2z" {...line} />
          <Line x1={12} y1={6.2} x2={12} y2={20.8} {...line} />
        </>
      ) : (
        <>
          <Circle cx={12} cy={8.5} r={4} {...line} />
          <Path d="M4.5 20.5c.8-3.8 3.8-6 7.5-6s6.7 2.2 7.5 6" {...line} />
        </>
      )}
    </Svg>
  );
}
