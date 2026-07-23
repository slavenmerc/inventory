import { query } from "@/lib/db";
import { apiError, json, requireUser } from "@/lib/http";

export async function GET(request: Request) {
  try {
    const user = await requireUser(request);
    const [locations, items, movements, users] = await Promise.all([
      query<{ id: number; name: string; description: string }>(
        "SELECT id, name, description FROM locations WHERE active = TRUE ORDER BY name",
      ),
      query<{
        id: number;
        name: string;
        inventory_code: string;
        description: string;
        location_id: number | null;
        location_name: string | null;
        updated_at: string;
      }>(
        `SELECT i.id, i.name, i.inventory_code, i.description, i.location_id,
                l.name AS location_name, i.updated_at
         FROM items i
         LEFT JOIN locations l ON l.id = i.location_id
         WHERE i.active = TRUE
         ORDER BY i.created_at DESC`,
      ),
      query<{
        id: number;
        item_id: number;
        item_name: string;
        from_location: string | null;
        to_location: string | null;
        moved_by_name: string;
        moved_at: string;
      }>(
        `SELECT m.id, m.item_id, i.name AS item_name,
                source.name AS from_location, destination.name AS to_location,
                u.full_name AS moved_by_name, m.moved_at
         FROM movements m
         JOIN items i ON i.id = m.item_id
         JOIN users u ON u.id = m.moved_by
         LEFT JOIN locations source ON source.id = m.from_location_id
         LEFT JOIN locations destination ON destination.id = m.to_location_id
         ORDER BY m.moved_at DESC
         LIMIT 200`,
      ),
      user.role === "admin"
        ? query<{
            id: number;
            full_name: string;
            username: string;
            role: "admin" | "employee";
            created_at: string;
          }>(
            "SELECT id, full_name, username, role, created_at FROM users WHERE active = TRUE ORDER BY created_at",
          )
        : Promise.resolve({ rows: [] }),
    ]);

    return json(
      {
        user,
        locations: locations.rows.map((row) => ({
          id: row.id,
          name: row.name,
          description: row.description,
        })),
        items: items.rows.map((row) => ({
          id: row.id,
          name: row.name,
          inventoryCode: row.inventory_code,
          description: row.description,
          locationId: row.location_id,
          locationName: row.location_name,
          updatedAt: row.updated_at,
        })),
        movements: movements.rows.map((row) => ({
          id: row.id,
          itemId: row.item_id,
          itemName: row.item_name,
          fromLocation: row.from_location,
          toLocation: row.to_location,
          movedByName: row.moved_by_name,
          movedAt: row.moved_at,
        })),
        users: users.rows.map((row) => ({
          id: row.id,
          fullName: row.full_name,
          username: row.username,
          role: row.role,
          createdAt: row.created_at,
        })),
      },
      200,
      { "Cache-Control": "no-store" },
    );
  } catch (error) {
    return apiError(error);
  }
}
