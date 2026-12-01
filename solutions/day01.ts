// Advent of Code 2026 - Day 1

export function part1(input: string): string | number {
  const lines = input.split(/\r?\n/);
  const map = new Map<number, number>();
  for (const line of lines) {
    const num = parseInt(line, 10);
    if (map.has(num)) {
      const current = map.get(num)!;
      map.set(num, current + 1);
    } else {
      map.set(num, 1);
    }
  }
  const maxList: number[] = [];
  const firstId = getMax(map);
  maxList.push(firstId);
  map.delete(firstId);

  const secondId = getMax(map);
  maxList.push(secondId);
  map.delete(secondId);

  const thirdId = getMax(map);
  maxList.push(thirdId);
  map.delete(thirdId);

  return maxList[0] * maxList[1] * maxList[2];
}

function getMax(map: Map<number, number>): number {
  let max = 0;
  let maxCount = 0;
  for(const id of map.keys()){
    const value = map.get(id);
    if(value && value > maxCount){
      max = id;
      maxCount = value;
    }
  }
  return max;
}

function getMin(map: Map<number, number>): number {
  let min = 0;
  let minCount = Number.MAX_VALUE;
  for(const id of map.keys()){
    const value = map.get(id);
    if(value && value < minCount){
      min = id;
      minCount = value;
    }
  }
  return min;
}


export function part2(input: string): string | number {
  const lines = input.split(/\r?\n/);
  const map = new Map<number, number>();
  for (const line of lines) {
    const num = parseInt(line, 10);
    if (map.has(num)) {
      const current = map.get(num)!;
      map.set(num, current + 1);
    } else {
      map.set(num, 1);
    }
  }
  // console.log(map);
  const minList: number[] = [];
  const firstId = getMin(map);
  minList.push(firstId);
  map.delete(firstId);

  const secondId = getMin(map);
  minList.push(secondId);
  map.delete(secondId);

  const thirdId = getMin(map);
  minList.push(thirdId);
  map.delete(thirdId);

  // console.log(minList);

  return minList[0] * minList[1] * minList[2];
}
