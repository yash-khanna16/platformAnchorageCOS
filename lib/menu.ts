// Meals that come with the stay. They date from when guests were served in their rooms
// and are not ordered in the app any more.
export const isIncludedMeal = (item: { category: string; isMealAvailable?: boolean }) =>
  item.category === "complementary meals" || item.isMealAvailable !== undefined;
