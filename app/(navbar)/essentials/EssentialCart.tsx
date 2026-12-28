import { Add, ArrowForward, Cancel, Close, Info, Remove } from "@mui/icons-material";
import Image from "next/image";
import Logo from "../../assets/favicon.png";
import React, { useEffect, useState } from "react";
import SwipeableDrawer from "@mui/material/SwipeableDrawer";
import LoginPage from "../../components/Login";
import { getAuthCustomer } from "@/app/actions/cookie";
import { placeOrder } from "@/app/actions/api";
import { useRouter, useSearchParams } from "next/navigation";
import { Modal, ModalClose, ModalDialog, DialogContent, Snackbar } from "@mui/joy";
import { useEssentialsCart } from "@/lib/EssentialsCartContext";
import { sendGAEvent } from '@next/third-parties/google'
import Lottie from "lottie-react";
import animationData from "../../assets/tick.json";

type DataType = {
  available: boolean;
  category: string;
  description: string;
  item_id: string;
  name: string;
  price: number;
  final_price: number;
  time_to_prepare: number;
  type: string;
};

type CartType = DataType & {
  quantity: number;
};

type CartPropsType = {
  cartOpen: boolean;
  setCartOpen: React.Dispatch<React.SetStateAction<boolean>>;
  expandedId: string | null;
  toggleExpand: (id: string) => void;
};

const Cart: React.FC<CartPropsType> = ({ cartOpen, setCartOpen, expandedId, toggleExpand }) => {
  const [note, setNote] = useState(false);
  const [noteContent, setNoteContent] = useState("");
  const [noteContentConfirm, setNoteContentConfirm] = useState("");
  const [noteError, setNoteError] = useState(false);
  const [placeOrderError, setPlaceOrderError] = useState(false);
  const [placeOrderModal, setPlaceOrderModal] = useState(false);
  const [confirmModal, setConfirmModal] = useState(false);
  const [errorModal, setErrorModal] = useState(false);
  const [timeToPrepare, setTimeToPrepare] = useState(0);
  const [notAvailable, setNotAvailable] = useState<{item_id: string, name: string, available: boolean}[]>([])
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [alert, setAlert] = useState(false);
  const [message, setMessage] = useState("");
  const searchParams = useSearchParams();
  const { cartEssentials, setCartEssentials } = useEssentialsCart();
  const router = useRouter();
  const handlePlaceOrder = async () => {
    setLoading(true);
    try {
      const auth = await getAuthCustomer();
      if (!auth) {
        setPlaceOrderModal(true);
        return;
      }
      const room = searchParams.get("room");
      const items = cartEssentials.map((item: CartType) => {
        return { item_id: item.item_id, qty: item.quantity };
      });
      const dataSend = {
        order_id: "",
        booking_id: auth.booking_id as string,
        room: room,
        remarks: noteContentConfirm,
        time_to_prepare: timeToPrepare,
        created_at: "",
        status: "Placed",
        items: items,
        coupon_id: null,
        delay: 0,
        email: auth.guest_email as string
      };
      const result = await placeOrder(dataSend);
      if (result.status === 200) {
        sendGAEvent("event", "placedOrder", { value: total, currency: "INR", items: items.length });
        let time_to_prepare = 0;
        result.data.details.items.forEach((element: any) => {
          time_to_prepare = time_to_prepare > element.time_to_prepare ? time_to_prepare : element.time_to_prepare;
        });
        setTimeToPrepare(time_to_prepare);
        setConfirmModal(true);
      } else if (result.data.notAvailable) {
        setNotAvailable(result.data.notAvailable);
        setErrorModal(true);
      } else {
        setAlert(true);
        setMessage(
          result.data.booking_expired
            ? "This booking is not active right now. Please contact the front desk."
            : "Something went wrong"
        );
      }
    } catch (error) {
      console.log("Something went wrong,", error);
      setAlert(true);
      setMessage("Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const handleAddItem = (item: DataType) => {
    setCartEssentials((prevCart) => {
      const existingItem = prevCart.find((cartItem) => cartItem.item_id === item.item_id);
      if (existingItem) {
        return prevCart.map((cartItem) =>
          cartItem.item_id === item.item_id ? { ...cartItem, quantity: cartItem.quantity + 1 } : cartItem
        );
      } else {
        return [...prevCart, { ...item, quantity: 1 }];
      }
    });
  };

  const handleRemoveItem = (item: DataType) => {
    setCartEssentials((prevCart) => {
      const existingItem = prevCart.find((cartItem) => cartItem.item_id === item.item_id);
      if (existingItem && existingItem.quantity > 1) {
        return prevCart.map((cartItem) =>
          cartItem.item_id === item.item_id ? { ...cartItem, quantity: cartItem.quantity - 1 } : cartItem
        );
      } else {
        return prevCart.filter((cartItem) => cartItem.item_id !== item.item_id);
      }
    });
  };

  useEffect(() => {
    setNoteError(false);
    setPlaceOrderError(false);
    let totalAmount = 0;
    cartEssentials.forEach((element) => {
      totalAmount += element.final_price * element.quantity;
    });
    if (cartEssentials.length === 0) setCartOpen(false);
    setTotal(totalAmount);
  }, [cartEssentials]);

  return (
    <div className="font-montserrat py-2">
      <div style={{ height: "100vh" }}>
        <div className="sticky top-0 z-10 bg-white border-b ">
          <div className="flex justify-between mb-1 p-2 items-center">
            <div className="flex items-end font-semibold text-2xl">
              <Image
                src={Logo}
                alt="Logo"
                width={36}
                height={36}
                onClick={() => {
                  setCartOpen(!cartOpen);
                }}
              />
            </div>
            <Close sx={{ color: "#111" }} className="relative top-0.5" onClick={() => setCartOpen(!cartOpen)} />
          </div>
        </div>
        <div className="p-3 text-2xl font-semibold border-b border-dashed ">Your Cart</div>

        {cartEssentials.map((item: CartType) => (
          <div key={item.item_id} className="p-3 border-b border-dashed">
            <div className="flex text-base justify-between">
              <div>
                <div className="text-lg">{item.name}</div>
                <div className="text-xs">₹ {item.final_price}</div>
              </div>

              <div className="relative border-red-500 border w-20 h-8 text-red-500 rounded-lg bg-red-50 flex items-center justify-center">
                <button onClick={() => handleRemoveItem(item)} className="absolute top-1 left-1">
                  <Remove fontSize="small" />
                </button>
                {item.quantity}
                <button onClick={() => handleAddItem(item)} className="absolute top-1 right-1">
                  <Add fontSize="small" />
                </button>
              </div>
            </div>
            <div className="mt-1 text-xs flex justify-between">
              {expandedId === item.item_id ? (
                <div>
                  {item.description}{" "}
                  <button className="font-medium text-red-500" onClick={() => toggleExpand(item.item_id)}>
                    show less
                  </button>
                </div>
              ) : (
                <div>
                  {item.description.split(" ").slice(0, 10).join(" ")}...{" "}
                  {item.description.length > 10 && (
                    <button className="font-medium text-red-500" onClick={() => toggleExpand(item.item_id)}>
                      read more
                    </button>
                  )}
                </div>
              )}
              <div className="flex justify-end w-24 text-sm ml-2">
                <span>₹ {item.final_price * item.quantity}</span>
              </div>
            </div>
          </div>
        ))}
        {/* <button
          className="text-xs p-2 rounded-lg mt-2 mx-3 border"
          onClick={() => {
            if (cart.length > 0) {
              setNote(!note);
            } else {
              setNoteError(true);
            }
          }}
        >
          Add a note for the restaurant
        </button> */}
        {noteError && <div className="p-2 mx-3 text-red-600 text-sm">At least add 1 item to add a note for the restaurant</div>}
        <div className="p-3 font-medium flex justify-between text-lg pb-24">
          <span>Total :</span>
          <span>₹ {total}</span>
        </div>
        <div className="fixed px-3 bottom-0 py-5 z-10 bg-white w-full">
          {placeOrderError && (
            <div className="p-2 mx-3 text-center text-red-600 text-sm">At least add 1 item to place an order</div>
          )}
          <button
            disabled={loading}
            className="p-3 border disabled:bg-opacity-90 text-xl font-medium text-white border-red-600 w-full bg-red-500 rounded-full"
            onClick={() => {
              if (cartEssentials.length > 0) {
                handlePlaceOrder();
              } else {
                setPlaceOrderError(true);
              }
            }}
          >
            Place Order
          </button>
        </div>
      </div>
      <SwipeableDrawer
        anchor={"bottom"}
        open={note}
        onClose={() => {
          setNote(false);
          setNoteContent("");
        }}
        onOpen={() => {
          setNote(true);
        }}
      >
        <div className="font-montserrat px-4 py-6" style={{ height: "50vh" }}>
          <div className="mx-2 text-slate-700 font-medium ">Add a note for the restaurant</div>
          <div className="py-2 mt-5 bg-white rounded-2xl">
            <textarea
              onChange={(e) => {
                setNoteContent(e.target.value);
              }}
              value={noteContent}
              rows={10}
              className="p-3 outline-none bg-gray-50 border w-full rounded-lg"
            />
          </div>
        </div>
        <div className="flex px-4 font-montserrat fixed bottom-4 w-full mt-5 gap-3">
          <button
            onClick={() => {
              setNoteContent("");
              setNote(false);
            }}
            className="w-1/2 py-2 border text-red-500 font-medium text-lg rounded-lg"
          >
            Clear
          </button>
          <button
            onClick={() => {
              setNoteContentConfirm(noteContent);
              setNote(false);
            }}
            className="w-1/2 py-2 border border-red-700 bg-red-500 text-white font-medium text-lg rounded-lg"
          >
            Save
          </button>
        </div>
      </SwipeableDrawer>
      <SwipeableDrawer
        anchor={"bottom"}
        open={placeOrderModal}
        onClose={() => {
          setPlaceOrderModal(false);
        }}
        onOpen={() => {
          setPlaceOrderModal(true);
        }}
      >
        <div className="px-4 py-2" style={{ height: "60vh" }}>
          <LoginPage setPlaceOrderModal={setPlaceOrderModal} />
        </div>
      </SwipeableDrawer>
      <Modal
        open={confirmModal}
        onClose={() => {
          setConfirmModal(false);
          setCartEssentials([]);
          const query = searchParams.toString();
          const newUrl = query ? `/account?${query}` : "/account";
          router.push(newUrl);
        }}
      >
        <ModalDialog style={{ width: "90vw" }}>
          <ModalClose style={{ zIndex: "10" }} />
          <DialogContent className="h-fit">
            <div className="flex flex-col h-32 items-center overflow-hidden ">
              <Lottie className="h-full scale-150" animationData={animationData} loop={false} />
            </div>
            <div className="font-semibold text-2xl text-gray-500  font-montserrat text-center">Your Order has been placed!</div>
            <div className="flex mt-2 mx-auto  font-montserrat text-gray-500 text-center font-medium ">
              Expected Waiting Time {timeToPrepare} mins
            </div>
            <button
              onClick={() => {
                setConfirmModal(false);
                setCartEssentials([]);
                const query = searchParams.toString();
                const newUrl = query ? `/timeline?${query}` : "/timeline";
                router.push(newUrl);
              }}
              className="p-3 border font-montserrat font-medium text-white border-red-600 w-full bg-red-500 mt-8 rounded-full"
            >
              Explore Journey<ArrowForward />
            </button>
            {/* <div className="flex justify-between">
              <div className=" capitalize">Item</div>
              <div>Qty</div>
            </div>
            {cart.map((item: CartType, index: number) => (
              <div key={index} className="flex justify-between border-b border-dashed">
                <div className=" capitalize">{item.name}</div>
                <div className="mr-2">{item.quantity}</div>
              </div>
            ))} */}
          </DialogContent>
        </ModalDialog>
      </Modal>
      <Modal
        open={errorModal}
        onClose={() => {
          setErrorModal(false);
        }}
      >
        <ModalDialog style={{ width: "90vw" }}>
          <ModalClose style={{ zIndex: "10" }} />
          <DialogContent className="h-fit">
            <div className="flex flex-col h-32 items-center overflow-hidden ">
              <Cancel className="h-20 scale-[300%] text-red-600" />
              <div className="font-semibold text-2xl text-center">Error placing order</div>
            </div>
            <div className="flex text-lg font-medium justify-between">
              <div>Following items are not available now</div>
            </div>
            <div className="flex my-2 font-medium justify-between">
              <div className=" capitalize">Item</div>
              <div>Qty</div>
            </div>
            {notAvailable.map((item_not_available, index: number) => (
              <div key={index} className="flex justify-between border-b border-dashed">
                <div className=" capitalize">{item_not_available.name}</div>
                <div className="mr-2">{cartEssentials.find((item)=> item.item_id === item_not_available.item_id)?.quantity}</div>
              </div>
            ))}
            <div className="mt-6 text-sm">Please try removing the above items and try again</div>
          </DialogContent>
        </ModalDialog>
      </Modal>
      <Snackbar
        open={alert}
        autoHideDuration={5000}
        onClose={() => {
          setAlert(false);
        }}
      >
        <div className="flex justify-between w-full">
          <div>
            <Info className="mr-1" />
            {message}
          </div>
          <div onClick={() => setAlert(false)} className="cursor-pointer hover:bg-[#f3eded]">
            <Close />
          </div>
        </div>
      </Snackbar>
    </div>
  );
};

export default Cart;
