// import UniqueException from "@/exceptions/unique-exception";
// import { UserServie } from "@/services/user-services";
// import { UserValidationSchema } from "@/types/user";
// import { NextRequest, NextResponse } from "next/server";

// // POST /api/users router (controler) ==> handles req and resp validation, formatting, handling errors and responses
// // service ==> business logic, data manipulation, etc
// // repository ==> data acces layer, everything related to the database and prisma

// export async function POST(request: NextRequest) {
//     const body = await request.json();

//     // validations
//     const parsedData = UserValidationSchema.safeParse(body)

//     if (!parsedData.success) {
//         return NextResponse.json({
//             error: parsedData.error.issues.map(i => ({ path: i.path, message: i.message }))
//         }, { status: 400 })
//     }

//     try {
//         const user = await UserServie.createUser(parsedData.data)
//         return NextResponse.json({ user }, { status: 201 })

//     } catch (err: any) {
//         if (err instanceof UniqueException) {
//             return NextResponse.json({ error: err.message }, { status: 400 })
//         }
//         console.error(err);
//         return NextResponse.json({ err }, { status: 500 })
//     }
// }

// sample of GET for cources
// export async function GET(request: NextRequest) {
//     // limit and offset are from query param
//     const { searchParams } = new URL("request.url");
//     const limit = searchParams.get("limit");
//     const offset = searchParams.get("offset");

//     const courses = await CourseService.getCourses({
//         limit: limit ? parseInt(limit) : undefined,
//         offset: offset ? parseInt(offset) : undefined
//     });

//     return NextResponse.json(courses, { status: 200 })
// }

