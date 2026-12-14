import React from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { C, F, alpha } from '../../theme';
import { fmtNum } from '../../domain/evolution';

export interface TrendPoint {
  value: number;
  label: string;
}

/**
 * Gráfico de linha da evolução.
 * `compact` desenha apenas a curva (sparkline dos cartões de resumo);
 * o modo completo mostra eixos, faixa preenchida e datas.
 */
export function TrendLine({
  points,
  unit,
  width,
  height,
  color = C.orange,
  compact = false,
  emptyLabel = 'Registre mais avaliações para visualizar a tendência.',
}: {
  points: TrendPoint[];
  unit: string;
  width: number;
  height?: number;
  color?: string;
  compact?: boolean;
  emptyLabel?: string;
}) {
  const chartHeight = height ?? (compact ? 38 : 156);

  if (!points.length) {
    return compact ? null : (
      <View style={{ height: 96, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={[st.empty, { fontFamily: F.body }]}>{emptyLabel}</Text>
      </View>
    );
  }

  const safeWidth = Math.max(compact ? 60 : 160, width);
  const left = compact ? 1 : 38;
  const right = compact ? 1 : 10;
  const top = compact ? 3 : 14;
  const bottom = compact ? 3 : 24;
  const innerW = Math.max(10, safeWidth - left - right);
  const innerH = Math.max(10, chartHeight - top - bottom);
  const values = points.map((point) => point.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min;

  const plotY = (value: number) => {
    if (range === 0) return top + innerH / 2;
    return top + ((max - value) / range) * innerH;
  };
  const plotX = (index: number) => {
    if (points.length === 1) return left + innerW / 2;
    return left + (index / (points.length - 1)) * innerW;
  };

  const coords = points.map((point, index) => ({ x: plotX(index), y: plotY(point.value) }));
  const linePath = coords.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`).join(' ');
  const areaPath = `${linePath} L ${coords[coords.length - 1].x} ${top + innerH} L ${coords[0].x} ${top + innerH} Z`;
  const axisValues = compact ? [] : [max, min + range / 2, min];

  return (
    <View>
      <Svg width={safeWidth} height={chartHeight}>
        {axisValues.map((value, index) => {
          const y = top + (index / 2) * innerH;
          return (
            <Line
              key={`axis-${index}`}
              x1={left}
              y1={y}
              x2={safeWidth - right}
              y2={y}
              stroke={C.line2}
              strokeDasharray={Platform.OS === 'web' ? '3 4' : '3,4'}
            />
          );
        })}
        {!compact && <Path d={areaPath} fill={alpha(color, 0.13)} />}
        <Path
          d={linePath}
          fill="none"
          stroke={color}
          strokeWidth={compact ? 1.7 : 2.2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {coords.length <= (compact ? 2 : 18)
          ? coords.map((point, index) => (
            <Circle
              key={`pt-${index}`}
              cx={point.x}
              cy={point.y}
              r={compact ? 2 : 3.4}
              fill={color}
              stroke={compact ? 'none' : C.bg}
              strokeWidth={compact ? 0 : 1.5}
            />
          ))
          : (
            <Circle
              cx={coords[coords.length - 1].x}
              cy={coords[coords.length - 1].y}
              r={3.4}
              fill={color}
              stroke={C.bg}
              strokeWidth={1.5}
            />
          )}
      </Svg>

      {!compact && (
        <>
          <View style={[st.axisValues, { top: top - 4, bottom: chartHeight - top - innerH - 10 }]}>
            {axisValues.map((value, index) => (
              <Text key={`value-${index}`} style={st.axisText} numberOfLines={1}>
                {fmtNum(value)} {unit}
              </Text>
            ))}
          </View>
          <View style={[st.axisDates, { paddingLeft: left, paddingRight: right, width: safeWidth }]}>
            <Text style={st.axisDate} numberOfLines={1}>{points[0].label}</Text>
            {points.length > 1 && (
              <Text style={st.axisDate} numberOfLines={1}>{points[points.length - 1].label}</Text>
            )}
          </View>
        </>
      )}
    </View>
  );
}

/** Versão somente-leitura do gráfico, usada nos cartões compactos. */
export function Sparkline({ points, color, width = 84 }: { points: TrendPoint[]; color?: string; width?: number }) {
  if (points.length < 2) return null;
  return <TrendLine points={points.slice(-10)} unit="" width={width} height={34} color={color} compact />;
}

const st = StyleSheet.create({
  axisValues: {
    position: 'absolute',
    left: 0,
    justifyContent: 'space-between',
  },
  axisText: {
    color: C.mut,
    fontFamily: F.mono,
    fontSize: 8,
  },
  axisDates: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  axisDate: {
    color: C.dim,
    fontFamily: F.body,
    fontSize: 9,
  },
  empty: {
    color: C.dim,
    fontSize: 12,
    textAlign: 'center',
  },
});

export default TrendLine;
